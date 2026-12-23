use quantumshield_records::{
    Context, DataKey, Error, KeyProvider, KeyRef, encrypt,
    policy::{Guarded, Operation, Outcome, Policy},
};
use std::cell::{Cell, RefCell};

const CTX: Context = Context {
    tenant: [1; 16],
    record: [2; 16],
    purpose: 3,
    revision: 1,
    key: KeyRef {
        id: [4; 16],
        version: 1,
    },
};

// Test-only stand-in for an opaque, externally authenticated bank session.
#[derive(Default)]
struct Session {
    allowed: Cell<bool>,
    offline: Cell<bool>,
    events: RefCell<Vec<(Operation, Outcome)>>,
}

impl Policy for &Session {
    fn authorize(&self, _: Operation, ctx: &Context) -> Result<(), Error> {
        if self.allowed.get() && *ctx == CTX {
            Ok(())
        } else {
            Err(Error::Denied)
        }
    }
    fn observe(&self, op: Operation, outcome: Outcome) -> Result<(), Error> {
        if self.offline.get() {
            return Err(Error::Unavailable);
        }
        self.events.borrow_mut().push((op, outcome));
        Ok(())
    }
}

struct Pending<'a>(&'a Session);
impl KeyProvider for Pending<'_> {
    fn wrap(&self, _: &Context, _: &DataKey) -> Result<Vec<u8>, Error> {
        panic!("denied requests must not reach provider")
    }
    fn unwrap(&self, _: &Context, _: &[u8]) -> Result<DataKey, Error> {
        self.0.allowed.set(false);
        Ok(DataKey::from_provider(zeroize::Zeroizing::new([7; 32])))
    }
}

#[test]
fn revoked_while_waiting_drops_provider_result() {
    let identity = Session::default();
    let adapter = Guarded::new(Pending(&identity), &identity);
    assert!(matches!(
        encrypt(&adapter, &CTX, b"example"),
        Err(Error::Denied)
    ));
    identity.allowed.set(true);
    assert!(matches!(adapter.unwrap(&CTX, &[1]), Err(Error::Denied)));
    assert_eq!(
        identity.events.borrow().as_slice(),
        [
            (Operation::Wrap, Outcome::Denied),
            (Operation::Unwrap, Outcome::Denied)
        ]
    );
}

#[cfg(feature = "synthetic")]
#[test]
fn audit_outage_suppresses_key_release() {
    use quantumshield_records::{decrypt, synthetic::Local};
    let identity = Session::default();
    identity.allowed.set(true);
    let adapter = Guarded::new(
        Local::new(CTX.tenant, CTX.key, |_, _| Ok(())).unwrap(),
        &identity,
    );
    let item = encrypt(&adapter, &CTX, b"example").unwrap();
    identity.offline.set(true);
    assert!(matches!(
        decrypt(&adapter, &CTX, &item),
        Err(Error::Unavailable)
    ));
    identity.offline.set(false);
    assert!(decrypt(&adapter, &CTX, &item).unwrap().as_slice() == b"example");
    assert_eq!(
        identity.events.borrow().as_slice(),
        [
            (Operation::Wrap, Outcome::Allowed),
            (Operation::Unwrap, Outcome::Allowed)
        ]
    );
}

#[test]
fn borrowed_columns_check_all_boundaries_before_copying() {
    use quantumshield_records::{Envelope, MAX_RECORD, MAX_WRAPPED};
    let wrapped = vec![1; MAX_WRAPPED + 1];
    let nonce = [2; 13];
    let body = vec![3; MAX_RECORD + 17];
    let load = |w, n, c| Envelope::from_columns(&wrapped[..w], &nonce[..n], &body[..c]);
    for (w, n, c) in [
        (0, 12, 17),
        (MAX_WRAPPED + 1, 12, 17),
        (1, 11, 17),
        (1, 13, 17),
        (1, 12, 16),
        (1, 12, MAX_RECORD + 17),
    ] {
        assert!(matches!(load(w, n, c), Err(Error::Rejected)));
    }
    for (w, c) in [(1, 17), (MAX_WRAPPED, MAX_RECORD + 16)] {
        let item = load(w, 12, c).unwrap();
        assert!(item.wrapped == wrapped[..w]);
        assert!(item.nonce == nonce[..12]);
        assert!(item.ciphertext == body[..c]);
    }
}
