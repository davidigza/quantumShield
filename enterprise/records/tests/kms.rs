//! Offline, single-slot key service double. No provider SDK or credentials.
use quantumshield_records::{
    Context, Envelope, Error, KeyProvider, KeyRef, MAX_WRAPPED, decrypt, encrypt,
    kms::{Client, Pinned, Reply},
    policy::{Guarded, Operation, Outcome, Policy},
    transaction::{Change, CommitError, RotationStore},
};
use std::cell::{Cell, RefCell};
use zeroize::Zeroizing;

const RESOURCE: &str = "synthetic/keys/record/versions/1";
const CTX: Context = Context {
    tenant: [1; 16],
    record: [2; 16],
    purpose: 3,
    revision: 4,
    key: KeyRef {
        id: [5; 16],
        version: 1,
    },
};

#[derive(Default, Clone, Copy)]
enum Fault {
    #[default]
    None,
    Fail(Error),
    Resource,
    Size(usize),
}

struct Service {
    ctx: Context,
    resource: &'static str,
    calls: Cell<usize>,
    fault: Cell<Fault>,
    key: RefCell<Option<Zeroizing<Vec<u8>>>>,
}

impl Default for Service {
    fn default() -> Self {
        Self {
            ctx: CTX,
            resource: RESOURCE,
            calls: Cell::default(),
            fault: Cell::default(),
            key: RefCell::default(),
        }
    }
}

impl Service {
    fn provider(&self) -> Pinned<&Self> {
        Pinned::new(
            self,
            self.ctx.tenant,
            self.ctx.key,
            self.resource.to_owned(),
        )
        .unwrap()
    }

    fn respond(
        &self,
        resource: &str,
        binding: &[u8],
        mut bytes: Zeroizing<Vec<u8>>,
    ) -> Result<Reply, Error> {
        self.calls.set(self.calls.get() + 1);
        assert_eq!(resource, self.resource);
        if binding != self.ctx.binding() {
            return Err(Error::Rejected);
        }
        let mut reply_resource = self.resource.to_owned();
        match self.fault.get() {
            Fault::None => {}
            Fault::Fail(error) => return Err(error),
            Fault::Resource => reply_resource.push('0'),
            Fault::Size(size) => bytes = Zeroizing::new(vec![0; size]),
        }
        Ok(Reply {
            resource: reply_resource,
            bytes,
        })
    }
}

impl Client for &Service {
    fn wrap(&self, resource: &str, binding: &[u8], key: &[u8; 32]) -> Result<Reply, Error> {
        let reply = self.respond(resource, binding, Zeroizing::new(vec![8; 48]))?;
        self.key.replace(Some(Zeroizing::new(key.to_vec())));
        Ok(reply)
    }

    fn unwrap(&self, resource: &str, binding: &[u8], wrapped: &[u8]) -> Result<Reply, Error> {
        assert_eq!(wrapped, [8; 48]);
        let key = self.key.borrow();
        self.respond(resource, binding, key.as_ref().unwrap().clone())
    }
}

#[test]
fn round_trip_requires_the_exact_binding() {
    let service = Service::default();
    let adapter = service.provider();
    let record = encrypt(&adapter, &CTX, b"example").unwrap();
    assert!(decrypt(&adapter, &CTX, &record).unwrap().as_slice() == b"example");
    for changed in [
        Context {
            record: [9; 16],
            ..CTX
        },
        Context { purpose: 9, ..CTX },
        Context { revision: 9, ..CTX },
    ] {
        // Test the provider itself, independent of content authentication.
        assert!(matches!(
            adapter.unwrap(&changed, &record.wrapped),
            Err(Error::Rejected)
        ));
        assert!(matches!(
            encrypt(&adapter, &changed, b"example"),
            Err(Error::Rejected)
        ));
    }
    assert_eq!(service.calls.get(), 8);
}

#[test]
fn wrong_identity_or_invalid_input_never_reaches_service() {
    let service = Service::default();
    let adapter = service.provider();
    for (ctx, reason) in [
        (
            Context {
                tenant: [9; 16],
                ..CTX
            },
            Error::Denied,
        ),
        (
            Context {
                key: KeyRef {
                    id: [9; 16],
                    ..CTX.key
                },
                ..CTX
            },
            Error::Denied,
        ),
        (
            Context {
                key: KeyRef {
                    version: 2,
                    ..CTX.key
                },
                ..CTX
            },
            Error::Denied,
        ),
        (Context { revision: 0, ..CTX }, Error::InvalidInput),
    ] {
        assert!(matches!(encrypt(&adapter, &ctx, b"example"), Err(e) if e == reason));
        assert!(matches!(adapter.unwrap(&ctx, &[8;48]), Err(e) if e == reason));
    }
    for size in [0, 32, MAX_WRAPPED + 1] {
        assert!(matches!(
            adapter.unwrap(&CTX, &vec![8; size]),
            Err(Error::Rejected)
        ));
    }
    assert_eq!(service.calls.get(), 0);
}

#[test]
fn invalid_responses_and_provider_failures_are_terminal() {
    let service = Service::default();
    let adapter = service.provider();
    let record = encrypt(&adapter, &CTX, b"example").unwrap();
    for (fault, reason) in [
        (Fault::Fail(Error::Denied), Error::Denied),
        (Fault::Fail(Error::Unavailable), Error::Unavailable),
        (Fault::Resource, Error::Rejected),
        (Fault::Size(0), Error::Rejected),
        (Fault::Size(31), Error::Rejected),
        (Fault::Size(MAX_WRAPPED + 1), Error::Rejected),
    ] {
        service.fault.set(fault);
        let before = service.calls.get();
        assert!(matches!(encrypt(&adapter, &CTX, b"example"), Err(e) if e == reason));
        assert_eq!(service.calls.get(), before + 1);
        assert!(matches!(adapter.unwrap(&CTX, &record.wrapped), Err(e) if e == reason));
        assert_eq!(service.calls.get(), before + 2);
    }
    service.fault.set(Fault::Size(32));
    assert!(matches!(
        encrypt(&adapter, &CTX, b"example"),
        Err(Error::Rejected)
    ));
    service.fault.set(Fault::Size(33));
    assert!(matches!(
        adapter.unwrap(&CTX, &record.wrapped),
        Err(Error::Rejected)
    ));
}

#[test]
fn invalid_resource_configuration_fails_before_use() {
    let service = Service::default();
    for resource in ["", "key name", "key\n", "key\0", &"x".repeat(4097)] {
        assert!(matches!(
            Pinned::new(&service, CTX.tenant, CTX.key, resource.to_owned()),
            Err(Error::InvalidInput)
        ));
    }
    assert_eq!(service.calls.get(), 0);
}

const NEXT: Context = Context {
    revision: CTX.revision + 1,
    key: KeyRef {
        version: 2,
        ..CTX.key
    },
    ..CTX
};

#[derive(Default)]
struct Session {
    revoked: Cell<bool>,
    revoke_on_ack: Cell<Option<Operation>>,
    events: RefCell<Vec<(Operation, Outcome)>>,
}

impl Policy for &Session {
    fn authorize(&self, _: Operation, ctx: &Context) -> Result<(), Error> {
        if self.revoked.get() || (*ctx != CTX && *ctx != NEXT) {
            return Err(Error::Denied);
        }
        Ok(())
    }

    fn observe(&self, op: Operation, outcome: Outcome) -> Result<(), Error> {
        self.events.borrow_mut().push((op, outcome));
        if self.revoke_on_ack.get() == Some(op) {
            self.revoked.set(true);
        }
        Ok(())
    }
}

#[test]
fn revocation_during_observation_suppresses_successful_provider_results() {
    let service = Service::default();
    let raw = service.provider();
    let record = encrypt(&raw, &CTX, b"example").unwrap();
    for op in [Operation::Unwrap, Operation::Wrap] {
        let session = Session::default();
        session.revoke_on_ack.set(Some(op));
        let provider = Guarded::new(service.provider(), &session);
        let result = match op {
            Operation::Unwrap => decrypt(&provider, &CTX, &record).map(|_| ()),
            Operation::Wrap => encrypt(&provider, &CTX, b"updated").map(|_| ()),
        };
        assert_eq!(result, Err(Error::Denied));
        assert_eq!(*session.events.borrow(), [(op, Outcome::Allowed)]);
    }
    assert_eq!(service.calls.get(), 3);
}

// Volatile host model. Only the exact authorized transition is accepted.
struct Migration<'a> {
    session: &'a Session,
    row: &'a RefCell<(Context, Envelope)>,
}

impl RotationStore for Migration<'_> {
    fn source(&self, expected: Context, next: Context) -> Result<(Context, Envelope), Error> {
        if self.session.revoked.get() || expected != CTX || next != NEXT {
            return Err(Error::Denied);
        }
        Ok(self.row.borrow().clone())
    }
    fn commit_rotation(
        &self,
        expected: Context,
        source: &Envelope,
        next: Context,
        encrypted: Envelope,
    ) -> Result<(), CommitError> {
        let mut row = self.row.borrow_mut();
        if self.session.revoked.get() || expected != CTX || next != NEXT {
            return Err(CommitError::Denied);
        }
        if expected != row.0 || source != &row.1 {
            return Err(CommitError::Conflict);
        }
        *row = (next, encrypted);
        Ok(())
    }
}

#[test]
fn guarded_rotation_survives_revocation_and_commits_only_with_fresh_authority() {
    let source = Service::default();
    let target = Service {
        ctx: NEXT,
        resource: "synthetic/keys/record/versions/2",
        ..Service::default()
    };
    let original = encrypt(&source.provider(), &CTX, b"example").unwrap();
    let initial = Session::default();
    let row = RefCell::new((CTX, original));
    for (stop, revoke_before_commit) in [
        (Some(Operation::Unwrap), false),
        (Some(Operation::Wrap), false),
        (None, true),
        (None, false),
    ] {
        let session = &Session::default();
        let store = Migration { session, row: &row };
        session.revoke_on_ack.set(stop);
        let old = Guarded::new(source.provider(), session);
        let new = Guarded::new(target.provider(), session);
        let change = {
            let row = store.row.borrow();
            assert!(row.0 == CTX);
            Change::rotate(&store, &old, &new, row.0, &row.1, NEXT.key.version)
        };
        if stop.is_some() {
            assert!(matches!(change, Err(Error::Denied)));
            if stop == Some(Operation::Unwrap) {
                assert_eq!(target.calls.get(), 0);
            }
        } else if revoke_before_commit {
            session.revoked.set(true);
            assert!(change.unwrap().commit() == Err(CommitError::Denied));
        } else {
            assert!(change.unwrap().commit() == Ok(NEXT));
            let row = store.row.borrow();
            assert!(row.0 == NEXT);
            assert!(decrypt(&new, &row.0, &row.1).unwrap().as_slice() == b"example");
            assert!(matches!(decrypt(&old, &row.0, &row.1), Err(Error::Denied)));
            continue;
        }
        // Verify the stored record independently under a different authorized session.
        let verifier = Guarded::new(source.provider(), &initial);
        let row = store.row.borrow();
        assert!(row.0 == CTX);
        assert!(decrypt(&verifier, &row.0, &row.1).unwrap().as_slice() == b"example");
    }
}

mod leases {
    use super::*;
    use quantumshield_records::kms::{ClientLease, Leased};

    // Numbers represent independently controlled workload generations, never credentials.
    #[derive(Default)]
    struct Bank {
        service: Service,
        current: Cell<u64>,
        issued: Cell<u64>,
        unavailable: Cell<bool>,
        replace_during_call: Cell<bool>,
        acquired: RefCell<Vec<Operation>>,
        released: Cell<usize>,
    }

    struct Lease<'a> {
        bank: &'a Bank,
        generation: u64,
        operation: Operation,
    }

    impl Bank {
        fn acquire(&self, operation: Operation) -> Result<Lease<'_>, Error> {
            self.acquired.borrow_mut().push(operation);
            if self.unavailable.get() {
                return Err(Error::Unavailable);
            }
            Ok(Lease {
                bank: self,
                generation: self.issued.get(),
                operation,
            })
        }
        fn provider(&self) -> impl KeyProvider + '_ {
            Pinned::new(
                Leased::new(|op| self.acquire(op)),
                CTX.tenant,
                CTX.key,
                RESOURCE.to_owned(),
            )
            .unwrap()
        }
    }

    impl Drop for Lease<'_> {
        fn drop(&mut self) {
            self.bank.released.set(self.bank.released.get() + 1);
        }
    }

    impl ClientLease for Lease<'_> {
        fn check_current(&self) -> Result<(), Error> {
            if self.generation != self.bank.current.get() {
                return Err(Error::Denied);
            }
            Ok(())
        }
    }

    impl Lease<'_> {
        fn finish(&self, reply: Result<Reply, Error>) -> Result<Reply, Error> {
            if self.bank.replace_during_call.replace(false) {
                self.bank.current.set(self.generation + 1);
            }
            reply
        }
    }

    impl Client for Lease<'_> {
        fn wrap(&self, resource: &str, binding: &[u8], key: &[u8; 32]) -> Result<Reply, Error> {
            assert_eq!(self.operation, Operation::Wrap);
            self.finish((&self.bank.service).wrap(resource, binding, key))
        }
        fn unwrap(&self, resource: &str, binding: &[u8], wrapped: &[u8]) -> Result<Reply, Error> {
            assert_eq!(self.operation, Operation::Unwrap);
            self.finish((&self.bank.service).unwrap(resource, binding, wrapped))
        }
    }

    #[test]
    fn renewal_is_independent_of_user_session_and_record_key() {
        let bank = Bank::default();
        let session = Session::default();
        let provider = Guarded::new(bank.provider(), &session);
        let item = encrypt(&provider, &CTX, b"example").unwrap();
        bank.current.set(1);
        assert!(matches!(
            decrypt(&provider, &CTX, &item),
            Err(Error::Denied)
        ));
        bank.unavailable.set(true);
        assert!(matches!(
            decrypt(&provider, &CTX, &item),
            Err(Error::Unavailable)
        ));
        assert_eq!(bank.service.calls.get(), 1);
        bank.issued.set(1);
        bank.unavailable.set(false);
        assert!(decrypt(&provider, &CTX, &item).unwrap().as_slice() == b"example");
        session.revoked.set(true);
        assert!(matches!(
            decrypt(&provider, &CTX, &item),
            Err(Error::Denied)
        ));
        assert_eq!(bank.service.calls.get(), 2);
        assert_eq!(bank.released.get(), 3);
        assert_eq!(
            *bank.acquired.borrow(),
            [
                Operation::Wrap,
                Operation::Unwrap,
                Operation::Unwrap,
                Operation::Unwrap
            ]
        );
    }

    #[test]
    fn pinning_precedes_acquisition_and_provider_errors_are_terminal() {
        let bank = Bank::default();
        let provider = bank.provider();
        assert!(matches!(
            encrypt(&provider, &NEXT, b"example"),
            Err(Error::Denied)
        ));
        assert!(matches!(
            provider.unwrap(&CTX, &[8; 32]),
            Err(Error::Rejected)
        ));
        assert!(bank.acquired.borrow().is_empty());
        bank.service.fault.set(Fault::Fail(Error::Unavailable));
        assert!(matches!(
            encrypt(&provider, &CTX, b"example"),
            Err(Error::Unavailable)
        ));
        assert_eq!(bank.service.calls.get(), 1);
        assert_eq!(*bank.acquired.borrow(), [Operation::Wrap]);
        assert_eq!(bank.released.get(), 1);
    }

    #[test]
    fn replacement_during_dispatch_suppresses_both_replies_without_replay() {
        for operation in [Operation::Wrap, Operation::Unwrap] {
            let bank = Bank::default();
            let item = encrypt(&bank.service.provider(), &CTX, b"example").unwrap();
            let session = Session::default();
            let provider = Guarded::new(bank.provider(), &session);
            bank.replace_during_call.set(true);
            let result = match operation {
                Operation::Wrap => encrypt(&provider, &CTX, b"new").map(|_| ()),
                Operation::Unwrap => decrypt(&provider, &CTX, &item).map(|_| ()),
            };
            assert_eq!(result, Err(Error::Denied));
            assert_eq!(bank.service.calls.get(), 2);
            assert_eq!(*bank.acquired.borrow(), [operation]);
            assert_eq!(bank.released.get(), 1);
            assert_eq!(*session.events.borrow(), [(operation, Outcome::Denied)]);
        }
    }
}
