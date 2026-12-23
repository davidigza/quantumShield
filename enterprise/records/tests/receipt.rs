use quantumshield_records::{
    Context, Envelope, Error, KeyRef,
    receipt::{Journal, OperationId, Receipt, Tracked},
    transaction::{AtomicStore, CommitError},
};
use std::cell::Cell;

const SCOPE: Context = Context {
    tenant: [1; 16],
    record: [2; 16],
    purpose: 3,
    revision: 1,
    key: KeyRef {
        id: [4; 16],
        version: 1,
    },
};

// Inject responses at the storage boundary without a provider or data keys.
struct Probe {
    response: Cell<Result<Option<Receipt>, Error>>,
    writes: Cell<usize>,
}
impl Journal for Probe {
    fn commit_once(
        &self,
        _: Option<Context>,
        receipt: Receipt,
        _: Envelope,
    ) -> Result<(), CommitError> {
        self.writes.set(self.writes.get() + 1);
        self.response.set(Ok(Some(receipt)));
        Err(CommitError::Indeterminate)
    }
    fn lookup(&self, _: OperationId) -> Result<Option<Receipt>, Error> {
        self.response.get()
    }
}

#[test]
fn reconciliation_checks_identity_and_never_writes() {
    let probe = Probe {
        response: Cell::new(Ok(None)),
        writes: Cell::new(0),
    };
    let id = OperationId::new(1).unwrap();
    let tracked = Tracked::new(&probe, SCOPE, id).unwrap();
    let dummy = || Envelope {
        wrapped: vec![],
        nonce: [0; 12],
        ciphertext: vec![],
    };
    assert_eq!(tracked.revision(), Ok(None));
    let wrong = Context {
        record: [9; 16],
        ..SCOPE
    };
    assert_eq!(
        tracked.compare_exchange(None, wrong, dummy()),
        Err(CommitError::Denied)
    );
    assert_eq!(
        tracked.compare_exchange(Some(wrong), SCOPE, dummy()),
        Err(CommitError::Denied)
    );
    assert_eq!(probe.writes.get(), 0);
    assert_eq!(
        tracked.compare_exchange(None, SCOPE, dummy()),
        Err(CommitError::Indeterminate)
    );
    assert_eq!(tracked.revision(), Ok(Some(1)));
    let other = Tracked::new(&probe, SCOPE, OperationId::new(2).unwrap()).unwrap();
    assert_eq!(other.revision(), Err(Error::Rejected));
    for committed in [
        wrong,
        Context {
            tenant: [9; 16],
            ..SCOPE
        },
        Context {
            purpose: 9,
            ..SCOPE
        },
        Context {
            revision: 0,
            ..SCOPE
        },
    ] {
        probe.response.set(Ok(Some(Receipt {
            operation: id,
            committed,
        })));
        assert_eq!(tracked.revision(), Err(Error::Rejected));
    }
    for error in [Error::Denied, Error::Unavailable] {
        probe.response.set(Err(error));
        assert_eq!(tracked.revision(), Err(error));
    }
    assert_eq!(probe.writes.get(), 1);
}

use quantumshield_records::{
    receipt::{RotationJournal, RotationReceipt, TrackedRotation},
    transaction::RotationStore,
};
struct RotationProbe {
    response: Cell<Result<Option<RotationReceipt>, Error>>,
}
impl RotationJournal for RotationProbe {
    fn source(&self, _: Context, _: Context) -> Result<(Context, Envelope), Error> {
        panic!("unexpected source read")
    }
    fn rotate_once(
        &self,
        _: &Envelope,
        _: RotationReceipt,
        _: Envelope,
    ) -> Result<(), CommitError> {
        panic!("unexpected rotation")
    }
    fn lookup_rotation(&self, _: OperationId) -> Result<Option<RotationReceipt>, Error> {
        self.response.get()
    }
}

#[test]
fn rotation_reconciliation_requires_exact_intent_without_source_access() {
    let probe = RotationProbe {
        response: Cell::new(Ok(None)),
    };
    let operation = OperationId::new(7).unwrap();
    let next = Context {
        revision: 2,
        key: KeyRef {
            version: 3,
            ..SCOPE.key
        },
        ..SCOPE
    };
    assert!(matches!(
        TrackedRotation::new(&probe, SCOPE, 1, operation),
        Err(Error::InvalidInput)
    ));
    let handle = TrackedRotation::new(&probe, SCOPE, 3, operation).unwrap();
    assert!(matches!(handle.confirmed(), Ok(None)));
    let dummy = Envelope {
        wrapped: vec![],
        nonce: [0; 12],
        ciphertext: vec![],
    };
    assert!(matches!(handle.source(next, next), Err(Error::Denied)));
    assert_eq!(
        handle.commit_rotation(next, &dummy, next, dummy.clone()),
        Err(CommitError::Denied)
    );
    for committed in [
        Context {
            revision: 3,
            ..next
        },
        Context {
            tenant: [5; 16],
            ..next
        },
        Context {
            record: [5; 16],
            ..next
        },
        Context { purpose: 8, ..next },
        Context {
            key: KeyRef {
                id: [5; 16],
                ..next.key
            },
            ..next
        },
        Context {
            key: KeyRef {
                version: 2,
                ..next.key
            },
            ..next
        },
    ] {
        assert!(matches!(
            handle.source(SCOPE, committed),
            Err(Error::Denied)
        ));
        assert_eq!(
            handle.commit_rotation(SCOPE, &dummy, committed, dummy.clone()),
            Err(CommitError::Denied)
        );
        probe.response.set(Ok(Some(RotationReceipt {
            expected: SCOPE,
            operation,
            committed,
        })));
        assert!(matches!(handle.confirmed(), Err(Error::Rejected)));
    }
    probe.response.set(Ok(Some(RotationReceipt {
        expected: SCOPE,
        operation: OperationId::new(8).unwrap(),
        committed: next,
    })));
    assert!(matches!(handle.confirmed(), Err(Error::Rejected)));
    for err in [Error::Denied, Error::Unavailable] {
        probe.response.set(Err(err));
        assert!(matches!(handle.confirmed(), Err(e) if e == err));
    }
    probe.response.set(Ok(Some(RotationReceipt {
        expected: SCOPE,
        operation,
        committed: next,
    })));
    assert!(matches!(handle.confirmed(), Ok(Some(c)) if c == next));
    let alternate = Context {
        key: KeyRef {
            version: 2,
            ..SCOPE.key
        },
        ..SCOPE
    };
    let other = TrackedRotation::new(&probe, alternate, 3, operation).unwrap();
    assert!(matches!(other.confirmed(), Err(Error::Rejected)));
}
