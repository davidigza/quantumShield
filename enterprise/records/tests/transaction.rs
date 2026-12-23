//! Single-record model. The mutex is only a stand-in for a database transaction.
use quantumshield_records::{
    Context, Envelope, Error, KeyRef, decrypt, encrypt,
    synthetic::Local,
    transaction::{AtomicStore, Change, CommitError, RotationStore},
};
use std::sync::{Barrier, Mutex};

const FIRST: Context = Context {
    tenant: [1; 16],
    record: [2; 16],
    purpose: 3,
    revision: 1,
    key: KeyRef {
        id: [4; 16],
        version: 1,
    },
};

#[derive(Default)]
struct Row {
    record: Option<(Context, Envelope)>,
    revoked: bool,
    abort: bool,
    lose_ack: bool,
    calls: usize,
}

#[derive(Default)]
struct Session(Mutex<Row>);

impl AtomicStore for Session {
    fn compare_exchange(
        &self,
        expected: Option<Context>,
        next: Context,
        item: Envelope,
    ) -> Result<(), CommitError> {
        self.save(expected, None, next, item)
    }
}

impl RotationStore for Session {
    fn source(&self, _: Context, _: Context) -> Result<(Context, Envelope), Error> {
        let row = self.0.lock().unwrap();
        if row.revoked {
            return Err(Error::Denied);
        }
        row.record.clone().ok_or(Error::Denied)
    }
    fn commit_rotation(
        &self,
        expected: Context,
        source: &Envelope,
        next: Context,
        item: Envelope,
    ) -> Result<(), CommitError> {
        self.save(Some(expected), Some(source), next, item)
    }
}

impl Session {
    fn save(
        &self,
        expected: Option<Context>,
        source: Option<&Envelope>,
        next: Context,
        item: Envelope,
    ) -> Result<(), CommitError> {
        let mut row = self.0.lock().unwrap();
        row.calls += 1;
        if row.revoked {
            return Err(CommitError::Denied);
        }
        if row.record.as_ref().map(|(ctx, _)| *ctx) != expected
            || source.is_some_and(|s| row.record.as_ref().map(|(_, item)| item) != Some(s))
        {
            return Err(CommitError::Conflict);
        }
        if row.abort {
            return Err(CommitError::Aborted);
        }
        row.record = Some((next, item));
        if row.lose_ack {
            return Err(CommitError::Indeterminate);
        }
        Ok(())
    }
}

#[test]
fn competing_rotation_and_write_have_one_winner() {
    let store = Session::default();
    let old = Local::new(FIRST.tenant, FIRST.key, |_, _| Ok(())).unwrap();
    let new = Local::new(
        FIRST.tenant,
        KeyRef {
            version: 2,
            ..FIRST.key
        },
        |_, _| Ok(()),
    )
    .unwrap();
    let item = encrypt(&old, &FIRST, b"before").unwrap();
    // Install the exact snapshot read by both writers before releasing either.
    store.0.lock().unwrap().record = Some((
        FIRST,
        Envelope {
            wrapped: item.wrapped.clone(),
            nonce: item.nonce,
            ciphertext: item.ciphertext.clone(),
        },
    ));
    let gate = Barrier::new(2);
    std::thread::scope(|scope| {
        let rotation = scope.spawn(|| {
            let change = Change::rotate(&store, &old, &new, FIRST, &item, 2);
            gate.wait();
            change.unwrap().commit()
        });
        let write = Change::replace(&store, &old, FIRST, b"after");
        gate.wait();
        let outcomes = [write.unwrap().commit(), rotation.join().unwrap()];
        assert_eq!(outcomes.iter().filter(|r| r.is_ok()).count(), 1);
        assert!(outcomes.contains(&Err(CommitError::Conflict)));
        let row = store.0.lock().unwrap();
        let (ctx, encrypted) = row.record.as_ref().unwrap();
        assert_eq!(ctx.revision, 2);
        assert!(outcomes.contains(&Ok(*ctx)));
        if outcomes[0].is_ok() {
            assert!(decrypt(&old, ctx, encrypted).unwrap().as_slice() == b"after");
        } else {
            assert!(decrypt(&new, ctx, encrypted).unwrap().as_slice() == b"before");
        }
    });
}

#[test]
fn explicit_failures_and_lost_ack_never_retry() {
    let store = Session::default();
    let key = Local::new(FIRST.tenant, FIRST.key, |_, _| Ok(())).unwrap();
    let create = || Change::create(&store, &key, FIRST, b"sample").unwrap();
    drop(create());
    assert_eq!(store.0.lock().unwrap().calls, 0);
    let change = create();
    store.0.lock().unwrap().revoked = true;
    assert!(change.commit() == Err(CommitError::Denied));
    {
        let mut row = store.0.lock().unwrap();
        row.revoked = false;
        row.abort = true;
    }
    assert!(create().commit() == Err(CommitError::Aborted));
    {
        let mut row = store.0.lock().unwrap();
        assert!(row.record.is_none());
        row.abort = false;
        row.lose_ack = true;
    }
    assert!(create().commit() == Err(CommitError::Indeterminate));
    {
        let row = store.0.lock().unwrap();
        assert_eq!(row.calls, 3);
        let (ctx, item) = row.record.as_ref().unwrap();
        assert!(*ctx == FIRST);
        assert!(decrypt(&key, ctx, item).unwrap().as_slice() == b"sample");
    }
    assert!(create().commit() == Err(CommitError::Conflict));
    let wrong = Context {
        record: [9; 16],
        ..FIRST
    };
    assert!(
        Change::replace(&store, &key, wrong, b"wrong")
            .unwrap()
            .commit()
            == Err(CommitError::Conflict)
    );
    let overflow = Context {
        revision: u64::MAX,
        ..FIRST
    };
    assert!(matches!(
        Change::replace(&store, &key, overflow, b"x"),
        Err(Error::InvalidInput)
    ));
    assert!(matches!(
        Change::create(&store, &key, overflow, b"x"),
        Err(Error::InvalidInput)
    ));
}

#[test]
fn conditional_checks_before_wrapping_and_again_at_commit() {
    use quantumshield_records::transaction::{
        Precondition::{Create, Match},
        PrepareError,
        TrustedState::{Present, Vacant},
    };
    use std::{cell::Cell, num::NonZeroU64};
    let store = Session::default();
    let calls = Cell::new(0);
    let provider = Local::new(FIRST.tenant, FIRST.key, |_, _| {
        calls.set(calls.get() + 1);
        Ok(())
    })
    .unwrap();
    let prepare =
        |state, requested| Change::conditional(&store, &provider, state, requested, b"example");
    let revision = |n| Match(NonZeroU64::new(n).unwrap());
    for (state, requested) in [
        (Vacant(FIRST), revision(1)),
        (Present(FIRST), Create),
        (Present(FIRST), revision(u64::MAX)),
        (
            Present(Context {
                revision: 2,
                ..FIRST
            }),
            revision(1),
        ),
    ] {
        assert!(matches!(
            prepare(state, requested),
            Err(PrepareError::Conflict)
        ));
    }
    assert_eq!(calls.get(), 0);
    assert_eq!(store.0.lock().unwrap().calls, 0);
    prepare(Vacant(FIRST), Create).unwrap().commit().unwrap();
    let stale = prepare(Present(FIRST), revision(1)).unwrap();
    let winner = prepare(Present(FIRST), revision(1))
        .unwrap()
        .commit()
        .unwrap();
    assert_eq!(winner.revision, 2);
    assert!(stale.commit() == Err(CommitError::Conflict));
    assert_eq!(calls.get(), 3);
}

#[test]
fn read_checks_authority_before_unwrap_and_holds_it_through_delivery() {
    use quantumshield_records::transaction::read_current;
    use std::cell::Cell;

    let authority = Mutex::new(Ok(FIRST));
    let acquire = || {
        let permit = authority.lock().unwrap();
        let ctx = (*permit)?;
        Ok((ctx, permit))
    };
    let transition = Cell::new(None);
    let calls = Cell::new(0);
    let provider = Local::new(FIRST.tenant, FIRST.key, |_, _| {
        calls.set(calls.get() + 1);
        // No store lock may be held while the provider runs.
        let mut state = authority
            .try_lock()
            .expect("permit held across provider call");
        if let Some(next) = transition.take() {
            *state = next;
        }
        Ok(())
    })
    .unwrap();
    let mut record = encrypt(&provider, &FIRST, b"example").unwrap();
    let newer = Context {
        revision: 2,
        ..FIRST
    };
    *authority.lock().unwrap() = Ok(newer);
    let forbidden = |_: &[u8]| -> () { panic!("unexpected delivery") };
    assert_eq!(
        read_current(&provider, &FIRST, &record, acquire, forbidden),
        Err(Error::Denied)
    );
    assert_eq!(calls.get(), 1);
    for (state, reason) in [
        (Ok(newer), Error::Denied),
        (
            Ok(Context {
                record: [9; 16],
                ..FIRST
            }),
            Error::Denied,
        ),
        (
            Ok(Context {
                key: KeyRef {
                    version: 2,
                    ..FIRST.key
                },
                ..FIRST
            }),
            Error::Denied,
        ),
        (Err(Error::Denied), Error::Denied),
        (Err(Error::Unavailable), Error::Unavailable),
    ] {
        *authority.lock().unwrap() = Ok(FIRST);
        transition.set(Some(state));
        assert_eq!(
            read_current(&provider, &FIRST, &record, acquire, forbidden),
            Err(reason)
        );
    }
    assert_eq!(calls.get(), 6);
    *authority.lock().unwrap() = Ok(FIRST);
    record.ciphertext[0] ^= 1;
    assert_eq!(
        read_current(&provider, &FIRST, &record, acquire, forbidden),
        Err(Error::Rejected)
    );
    record.ciphertext[0] ^= 1;
    let size = read_current(&provider, &FIRST, &record, acquire, |bytes| {
        assert!(authority.try_lock().is_err());
        assert!(bytes == b"example");
        bytes.len()
    })
    .unwrap();
    assert_eq!(size, 7);
    assert!(authority.try_lock().is_ok());
    assert_eq!(calls.get(), 8);
}

#[test]
fn same_context_candidates_require_the_exact_committed_envelope() {
    use quantumshield_records::{synthetic::Operation, transaction::read_committed};
    use std::cell::Cell;
    let calls = Cell::new(0);
    let provider = Local::new(FIRST.tenant, FIRST.key, |op, _| {
        if op == Operation::Unwrap {
            calls.set(calls.get() + 1);
        }
        Ok(())
    })
    .unwrap();
    let winner = encrypt(&provider, &FIRST, b"saved").unwrap();
    let other = encrypt(&provider, &FIRST, b"other").unwrap();
    let denied = |_: &[u8]| -> () { panic!("uncommitted data delivered") };
    let acquire = || Ok((FIRST, &winner));
    assert_eq!(
        read_committed(&provider, &FIRST, &other, acquire, denied),
        Err(Error::Denied)
    );
    for field in 0..3 {
        let mut changed = Envelope {
            nonce: winner.nonce,
            wrapped: winner.wrapped.clone(),
            ciphertext: winner.ciphertext.clone(),
        };
        match field {
            0 => changed.nonce[0] ^= 1,
            1 => changed.wrapped[0] ^= 1,
            _ => changed.ciphertext[0] ^= 1,
        }
        assert_eq!(
            read_committed(&provider, &FIRST, &changed, acquire, denied),
            Err(Error::Denied)
        );
    }
    assert_eq!(calls.get(), 0);
    let mut authorities = [&winner, &other].into_iter();
    assert_eq!(
        read_committed(
            &provider,
            &FIRST,
            &winner,
            || Ok((FIRST, authorities.next().unwrap())),
            denied
        ),
        Err(Error::Denied)
    );
    assert_eq!(calls.get(), 1);
    let independent_copy = Envelope {
        nonce: winner.nonce,
        wrapped: winner.wrapped.clone(),
        ciphertext: winner.ciphertext.clone(),
    };
    assert_eq!(
        read_committed(&provider, &FIRST, &independent_copy, acquire, |bytes| bytes
            == b"saved"),
        Ok(true)
    );
    assert_eq!(calls.get(), 2);
}

#[test]
fn rotation_rejects_an_alternate_source_and_rechecks_at_commit() {
    use quantumshield_records::synthetic::Operation;
    use std::cell::Cell;
    let store = Session::default();
    let unwraps = Cell::new(0);
    let wraps = Cell::new(0);
    let old = Local::new(FIRST.tenant, FIRST.key, |op, _| {
        if op == Operation::Unwrap {
            unwraps.set(unwraps.get() + 1);
        }
        Ok(())
    })
    .unwrap();
    let new = Local::new(
        FIRST.tenant,
        KeyRef {
            version: 2,
            ..FIRST.key
        },
        |_, _| {
            wraps.set(wraps.get() + 1);
            Ok(())
        },
    )
    .unwrap();
    let winner = encrypt(&old, &FIRST, b"saved").unwrap();
    let other = encrypt(&old, &FIRST, b"other").unwrap();
    let mut invalid = winner.clone();
    invalid.wrapped.clear();
    assert!(matches!(
        Change::rotate(&store, &old, &new, FIRST, &invalid, 2),
        Err(Error::Rejected)
    ));
    let stale = Context {
        revision: 2,
        ..FIRST
    };
    store.0.lock().unwrap().record = Some((stale, winner.clone()));
    assert!(matches!(
        Change::rotate(&store, &old, &new, FIRST, &winner, 2),
        Err(Error::Denied)
    ));
    store.0.lock().unwrap().record = Some((FIRST, winner.clone()));
    store.0.lock().unwrap().revoked = true;
    assert!(matches!(
        Change::rotate(&store, &old, &new, FIRST, &winner, 2),
        Err(Error::Denied)
    ));
    store.0.lock().unwrap().revoked = false;
    assert!(matches!(
        Change::rotate(&store, &old, &new, FIRST, &other, 2),
        Err(Error::Denied)
    ));
    assert_eq!((unwraps.get(), wraps.get()), (0, 0));
    let pending = Change::rotate(&store, &old, &new, FIRST, &winner, 2).unwrap();
    assert_eq!((unwraps.get(), wraps.get()), (1, 1));
    store.0.lock().unwrap().record = Some((FIRST, other));
    assert!(pending.commit() == Err(CommitError::Conflict));
    let row = store.0.lock().unwrap();
    let (ctx, item) = row.record.as_ref().unwrap();
    assert!(*ctx == FIRST);
    assert!(decrypt(&old, ctx, item).unwrap().as_slice() == b"other");
}

#[test]
fn malformed_reads_stop_before_permit_acquisition() {
    use quantumshield_records::{
        MAX_RECORD, MAX_WRAPPED,
        transaction::{read_committed, read_current},
    };
    use std::cell::Cell;
    let provider = Local::new(FIRST.tenant, FIRST.key, |_, _| {
        panic!("unexpected key access")
    })
    .unwrap();
    let calls = Cell::new(0);
    for (wrapped, ciphertext) in [
        (0, 17),
        (MAX_WRAPPED + 1, 17),
        (1, 16),
        (1, MAX_RECORD + 17),
    ] {
        let item = Envelope {
            wrapped: vec![1; wrapped],
            nonce: [0; 12],
            ciphertext: vec![2; ciphertext],
        };
        let acquire = || {
            calls.set(calls.get() + 1);
            Ok((FIRST, &item))
        };
        let forbidden = |_: &[u8]| -> () { panic!("unexpected delivery") };
        assert_eq!(
            read_current(&provider, &FIRST, &item, acquire, forbidden),
            Err(Error::Rejected)
        );
        assert_eq!(
            read_committed(&provider, &FIRST, &item, acquire, forbidden),
            Err(Error::Rejected)
        );
    }
    assert_eq!(calls.get(), 0);
}
