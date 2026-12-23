//! Test pipe for four-byte synthetic messages. Never expose as a network service.
#![forbid(unsafe_code)]
use quantumshield_records::{
    Context, Envelope, Error, KeyRef,
    receipt::{Journal, OperationId, Receipt, Tracked},
    synthetic::Local,
    transaction::{
        AtomicStore, Change, CommitError, Precondition, PrepareError, TrustedState, read_committed,
    },
};
use std::io::{Read, Write, stdin, stdout};
use zeroize::Zeroizing;

use std::{cell::RefCell, rc::Rc};

// Single-threaded, volatile model of the host transaction.
#[derive(Default)]
struct TestStore(RefCell<Database>);

#[derive(Default)]
struct Database {
    row: Option<(Context, Rc<Envelope>)>,
    receipts: Vec<Receipt>,
}

impl TestStore {
    fn save(
        &self,
        expected: Option<Context>,
        next: Context,
        encrypted: Envelope,
        operation: Option<OperationId>,
    ) -> Result<(), CommitError> {
        let mut db = self.0.borrow_mut();
        if next.tenant != [1; 16] || next.record != [2; 16] || next.purpose != 3 {
            return Err(CommitError::Denied);
        }
        if db.row.as_ref().map(|(ctx, _)| *ctx) != expected {
            return Err(CommitError::Conflict);
        }
        if let Some(operation) = operation {
            if db.receipts.iter().any(|r| r.operation == operation) {
                return Err(CommitError::Conflict);
            }
            if db.receipts.len() >= 64 {
                return Err(CommitError::Aborted);
            }
            db.receipts.push(Receipt {
                operation,
                committed: next,
            });
        }
        db.row = Some((next, Rc::new(encrypted)));
        Ok(())
    }
}

impl AtomicStore for TestStore {
    fn compare_exchange(
        &self,
        expected: Option<Context>,
        next: Context,
        encrypted: Envelope,
    ) -> Result<(), CommitError> {
        self.save(expected, next, encrypted, None)
    }
}

impl Journal for TestStore {
    fn commit_once(
        &self,
        expected: Option<Context>,
        receipt: Receipt,
        encrypted: Envelope,
    ) -> Result<(), CommitError> {
        self.save(
            expected,
            receipt.committed,
            encrypted,
            Some(receipt.operation),
        )
    }
    fn lookup(&self, operation: OperationId) -> Result<Option<Receipt>, Error> {
        Ok(self
            .0
            .borrow()
            .receipts
            .iter()
            .find(|r| r.operation == operation)
            .copied())
    }
}

fn main() -> std::io::Result<()> {
    let trusted = Context {
        tenant: [1; 16],
        record: [2; 16],
        purpose: 3,
        revision: 1,
        key: KeyRef {
            id: [4; 16],
            version: 1,
        },
    };
    let provider = Local::new(trusted.tenant, trusted.key, |_, ctx| {
        if ctx.record == [2; 16] {
            Ok(())
        } else {
            Err(quantumshield_records::Error::Denied)
        }
    })
    .unwrap();
    let stored = TestStore::default();
    let mut input = stdin().lock();
    let mut output = stdout().lock();
    loop {
        let mut frame = Zeroizing::new([0u8; 45]);
        if input.read(&mut frame[..1])? == 0 {
            return Ok(());
        }
        input.read_exact(&mut frame[1..])?;
        let mut reply = Zeroizing::new([0u8; 29]);
        reply[13..].copy_from_slice(&frame[29..]);
        if frame[1..17] == trusted.record {
            let tracked = OperationId::new(u128::from_be_bytes(frame[29..45].try_into().unwrap()))
                .and_then(|id| Tracked::new(&stored, trusted, id).ok());
            match (frame[0], tracked.as_ref()) {
                (1, None) | (3, Some(_)) => {
                    let sink: &dyn AtomicStore = match &tracked {
                        Some(handle) => handle,
                        None => &stored,
                    };
                    let state = stored
                        .0
                        .borrow()
                        .row
                        .as_ref()
                        .map_or(TrustedState::Vacant(trusted), |(ctx, _)| {
                            TrustedState::Present(*ctx)
                        });
                    // This fixed-length test pipe reserves zero for explicit creation.
                    let revision = u64::from_be_bytes(frame[17..25].try_into().unwrap());
                    let requested = std::num::NonZeroU64::new(revision)
                        .map_or(Precondition::Create, Precondition::Match);
                    reply[0] = match Change::conditional(
                        sink,
                        &provider,
                        state,
                        requested,
                        &frame[25..29],
                    ) {
                        Err(PrepareError::Conflict) => 2,
                        Err(PrepareError::Failed(quantumshield_records::Error::Denied)) => 0,
                        Err(PrepareError::Failed(_)) => 3,
                        Ok(change) => match change.commit() {
                            Ok(_) => 1,
                            Err(CommitError::Denied) => 0,
                            Err(CommitError::Conflict) => 2,
                            Err(CommitError::Aborted) => 3,
                            Err(CommitError::Indeterminate) => 4,
                        },
                    };
                }
                (4, Some(handle)) => {
                    reply[0] = match handle.revision() {
                        Ok(Some(revision)) => {
                            reply[1..9].copy_from_slice(&revision.to_be_bytes());
                            1
                        }
                        Ok(None) => 4,
                        Err(_) => 0,
                    };
                }
                (2, None) => {
                    let snapshot = stored.0.borrow().row.clone();
                    if let Some((ctx, item)) = snapshot {
                        // This single-threaded fixture authorizes one fixed identity.
                        let acquire = || {
                            let row = stored.0.borrow();
                            let current = row.row.as_ref().ok_or(Error::Denied)?.0;
                            if current
                                != (Context {
                                    revision: current.revision,
                                    ..trusted
                                })
                            {
                                return Err(Error::Denied);
                            }
                            let permit = std::cell::Ref::filter_map(row, |db| {
                                db.row.as_ref().map(|(_, item)| item.as_ref())
                            })
                            .map_err(|_| Error::Denied)?;
                            Ok((current, permit))
                        };
                        if read_committed(&provider, &ctx, &item, acquire, |clear| {
                            reply[1..9].copy_from_slice(&ctx.revision.to_be_bytes());
                            reply[9..13].copy_from_slice(clear);
                        })
                        .is_ok()
                        {
                            reply[0] = 1;
                        }
                    }
                }
                _ => {}
            }
        }
        output.write_all(&*reply)?;
        output.flush()?;
    }
}
