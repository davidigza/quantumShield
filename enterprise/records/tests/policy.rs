//! Synthetic provider policy and untrusted storage regression cases.
use quantumshield_records::{
    Context, DataKey, Envelope, Error, KeyProvider, KeyRef, MAX_RECORD, MAX_WRAPPED, decrypt,
    encrypt,
    synthetic::{Local, Operation},
};
use std::cell::{Cell, RefCell};

const BASE: Context = Context {
    tenant: [1; 16],
    record: [2; 16],
    purpose: 3,
    revision: 1,
    key: KeyRef {
        id: [4; 16],
        version: 1,
    },
};

// Comparing only errors avoids dumping any successful output on failure.
fn fails<T>(result: Result<T, Error>, error: Error) {
    assert_eq!(result.err(), Some(error));
}

#[test]
fn credential_is_checked_per_operation_without_fallback() {
    let grant = Cell::new(Ok(Operation::Wrap));
    let provider = Local::new(BASE.tenant, BASE.key, |op, ctx| {
        if grant.get()? == op && ctx.record == BASE.record {
            Ok(())
        } else {
            Err(Error::Denied)
        }
    })
    .unwrap();
    let sealed = encrypt(&provider, &BASE, b"synthetic").unwrap();
    fails(decrypt(&provider, &BASE, &sealed), Error::Denied);
    grant.set(Ok(Operation::Unwrap));
    fails(encrypt(&provider, &BASE, b"x"), Error::Denied);
    assert!(decrypt(&provider, &BASE, &sealed).unwrap().as_slice() == b"synthetic");
    for error in [Error::Denied, Error::Unavailable] {
        grant.set(Err(error));
        fails(decrypt(&provider, &BASE, &sealed), error);
        fails(encrypt(&provider, &BASE, b"x"), error);
    }
}

#[test]
fn rotation_requires_explicit_migration_and_old_key_retirement() {
    let write = Cell::new(true);
    let retired = Cell::new(false);
    let old = Local::new(BASE.tenant, BASE.key, |op, _| {
        if retired.get() || (!write.get() && op == Operation::Wrap) {
            Err(Error::Denied)
        } else {
            Ok(())
        }
    })
    .unwrap();
    let original = encrypt(&old, &BASE, b"sample").unwrap();
    write.set(false);
    fails(encrypt(&old, &BASE, b"x"), Error::Denied);
    let next = Context {
        key: KeyRef {
            version: 2,
            ..BASE.key
        },
        revision: 2,
        ..BASE
    };
    let current = Local::new(next.tenant, next.key, |_, _| Ok(())).unwrap();
    fails(decrypt(&current, &BASE, &original), Error::Denied);
    fails(decrypt(&current, &next, &original), Error::Rejected);
    for version in [0, BASE.key.version] {
        fails(
            quantumshield_records::prepare_rotation(&old, &current, &BASE, &original, version),
            Error::InvalidInput,
        );
    }
    let exhausted = Context {
        revision: u64::MAX,
        ..BASE
    };
    fails(
        quantumshield_records::prepare_rotation(&old, &current, &exhausted, &original, 2),
        Error::InvalidInput,
    );
    let offline = Local::new(next.tenant, next.key, |_, _| Err(Error::Unavailable)).unwrap();
    fails(
        quantumshield_records::prepare_rotation(&old, &offline, &BASE, &original, 2),
        Error::Unavailable,
    );
    assert!(decrypt(&old, &BASE, &original).unwrap().as_slice() == b"sample");
    let (updated, migrated) =
        quantumshield_records::prepare_rotation(&old, &current, &BASE, &original, 2).unwrap();
    assert!(updated == next);
    assert!(migrated.ciphertext != original.ciphertext);
    retired.set(true);
    fails(decrypt(&old, &BASE, &original), Error::Denied);
    assert!(decrypt(&current, &next, &migrated).unwrap().as_slice() == b"sample");
}

#[test]
fn storage_tampering_and_cross_tenant_substitution() {
    let provider = Local::new(BASE.tenant, BASE.key, |_, _| Ok(())).unwrap();
    let mut item = encrypt(&provider, &BASE, b"sample").unwrap();
    for context in [
        Context {
            tenant: [5; 16],
            ..BASE
        },
        Context {
            key: KeyRef {
                id: [6; 16],
                ..BASE.key
            },
            ..BASE
        },
        Context {
            key: KeyRef {
                version: 2,
                ..BASE.key
            },
            ..BASE
        },
    ] {
        fails(decrypt(&provider, &context, &item), Error::Denied);
    }
    for context in [
        Context {
            record: [5; 16],
            ..BASE
        },
        Context { purpose: 4, ..BASE },
        Context {
            revision: 2,
            ..BASE
        },
    ] {
        fails(provider.unwrap(&context, &item.wrapped), Error::Rejected);
    }
    for i in 0..item.wrapped.len() {
        item.wrapped[i] ^= 1;
        fails(decrypt(&provider, &BASE, &item), Error::Rejected);
        item.wrapped[i] ^= 1;
    }
    for i in 0..item.ciphertext.len() {
        item.ciphertext[i] ^= 1;
        fails(decrypt(&provider, &BASE, &item), Error::Rejected);
        item.ciphertext[i] ^= 1;
    }
    item.nonce[0] ^= 1;
    fails(decrypt(&provider, &BASE, &item), Error::Rejected);
    item.nonce[0] ^= 1;
    item.wrapped = encrypt(&provider, &BASE, b"sample").unwrap().wrapped;
    fails(decrypt(&provider, &BASE, &item), Error::Rejected);
}

// Deliberately ignore context in this fake so provider rejection cannot
// mask a missing content authentication check. Never persist its data key.
struct Unbound {
    key: RefCell<Option<zeroize::Zeroizing<[u8; 32]>>>,
    size: usize,
}

impl KeyProvider for Unbound {
    fn wrap(&self, _: &Context, key: &DataKey) -> Result<Vec<u8>, Error> {
        self.key
            .replace(Some(zeroize::Zeroizing::new(*key.as_bytes())));
        Ok(vec![1; self.size])
    }
    fn unwrap(&self, _: &Context, _: &[u8]) -> Result<DataKey, Error> {
        self.key
            .borrow()
            .clone()
            .map(DataKey::from_provider)
            .ok_or(Error::Unavailable)
    }
}

#[test]
fn content_authentication_is_independent_of_provider_policy() {
    let provider = Unbound {
        key: RefCell::default(),
        size: MAX_WRAPPED,
    };
    let mut item = encrypt(&provider, &BASE, b"x").unwrap();
    assert!(decrypt(&provider, &BASE, &item).unwrap().as_slice() == b"x");
    for context in [
        Context {
            tenant: [5; 16],
            ..BASE
        },
        Context {
            record: [5; 16],
            ..BASE
        },
        Context { purpose: 4, ..BASE },
        Context {
            revision: 2,
            ..BASE
        },
        Context {
            key: KeyRef {
                id: [6; 16],
                ..BASE.key
            },
            ..BASE
        },
        Context {
            key: KeyRef {
                version: 2,
                ..BASE.key
            },
            ..BASE
        },
    ] {
        fails(decrypt(&provider, &context, &item), Error::Rejected);
    }
    item.wrapped[0] ^= 1;
    fails(decrypt(&provider, &BASE, &item), Error::Rejected);
}

#[test]
fn bounds_and_invalid_context_precede_provider_access() {
    let provider = Local::new(BASE.tenant, BASE.key, |_, _| {
        panic!("Unexpected provider access")
    })
    .unwrap();
    let mut item = Envelope {
        wrapped: vec![0; 60],
        nonce: [0; 12],
        ciphertext: vec![0; 17],
    };
    for context in [
        Context {
            tenant: [0; 16],
            ..BASE
        },
        Context {
            record: [0; 16],
            ..BASE
        },
        Context { purpose: 0, ..BASE },
        Context {
            revision: 0,
            ..BASE
        },
        Context {
            key: KeyRef {
                id: [0; 16],
                ..BASE.key
            },
            ..BASE
        },
        Context {
            key: KeyRef {
                version: 0,
                ..BASE.key
            },
            ..BASE
        },
    ] {
        fails(encrypt(&provider, &context, b"x"), Error::InvalidInput);
        fails(decrypt(&provider, &context, &item), Error::InvalidInput);
    }
    for size in [0, MAX_RECORD + 1] {
        fails(
            encrypt(&provider, &BASE, &vec![0; size]),
            Error::InvalidInput,
        );
        item.ciphertext = vec![0; size + 16];
        fails(decrypt(&provider, &BASE, &item), Error::Rejected);
    }
    item.ciphertext = vec![0; 17];
    for size in [0, MAX_WRAPPED + 1] {
        item.wrapped = vec![0; size];
        fails(decrypt(&provider, &BASE, &item), Error::Rejected);
        let invalid = Unbound {
            key: RefCell::default(),
            size,
        };
        fails(encrypt(&invalid, &BASE, b"x"), Error::Rejected);
    }
    let valid = Local::new(BASE.tenant, BASE.key, |_, _| Ok(())).unwrap();
    let input = vec![42; MAX_RECORD];
    let full = encrypt(&valid, &BASE, &input).unwrap();
    assert!(decrypt(&valid, &BASE, &full).unwrap().as_slice() == input);
}
