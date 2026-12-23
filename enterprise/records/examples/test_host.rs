//! Test pipe for four-byte synthetic messages. Never expose as a network service.
#![forbid(unsafe_code)]
use quantumshield_records::{
    Context, Envelope, Error, KeyRef, decrypt, prepare_rotation,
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
    let initial = Context {
        tenant: [1; 16],
        record: [2; 16],
        purpose: 3,
        revision: 1,
        key: KeyRef {
            id: [4; 16],
            version: 1,
        },
    };
    let demo = std::env::args().nth(1).as_deref() == Some("--demo");
    let online = std::cell::Cell::new(true);
    let issue = |key| {
        Local::new(initial.tenant, key, |_, ctx| {
            if ctx.record != initial.record {
                Err(Error::Denied)
            } else if !online.get() {
                Err(Error::Unavailable)
            } else {
                Ok(())
            }
        })
    };
    let mut trusted = initial;
    let mut provider =
        issue(initial.key).map_err(|_| std::io::Error::other("Synthetic provider unavailable"))?;
    let mut stored = TestStore::default();
    let mut owner = true;
    let mut revoked = false;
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
        let action = frame[0];
        let bound = frame[1..17] == trusted.record;
        // Test operator controls are local to this process. No real identities.
        if demo && bound && (8..=13).contains(&action) {
            match action {
                8 => owner = false,
                9 => owner = true,
                10 => revoked = true,
                11 => online.set(false),
                12 => online.set(true),
                _ => {
                    provider = issue(initial.key)
                        .map_err(|_| std::io::Error::other("Synthetic reset failed"))?;
                    stored = TestStore::default();
                    trusted = initial;
                    owner = true;
                    revoked = false;
                    online.set(true);
                }
            }
            reply[0] = 1;
        } else if demo && bound && owner && !revoked && (5..=7).contains(&action) {
            let snapshot = stored.0.borrow().row.clone();
            if let Some((ctx, item)) = snapshot {
                match action {
                    5 => {
                        reply[0] = 1;
                        reply[1..9].copy_from_slice(&ctx.revision.to_be_bytes());
                        reply[9..13].copy_from_slice(&ctx.key.version.to_be_bytes());
                        reply[13..].copy_from_slice(&item.ciphertext[..16]);
                    }
                    6 => {
                        // This host runs serially, with no interleaving between
                        // snapshot and save. Retire the prior key only on success.
                        if let Some(version) = ctx.key.version.checked_add(1)
                            && let Ok(next) = issue(KeyRef { version, ..ctx.key })
                            && let Ok((updated, encrypted)) =
                                prepare_rotation(&provider, &next, &ctx, &item, version)
                            && stored.save(Some(ctx), updated, encrypted, None).is_ok()
                        {
                            trusted = updated;
                            provider = next;
                            reply[0] = 1;
                        }
                    }
                    _ => {
                        let mut copy = (*item).clone();
                        copy.ciphertext[0] ^= 1;
                        // Success would indicate a failed integrity test.
                        reply[0] = u8::from(decrypt(&provider, &ctx, &copy).is_ok());
                    }
                }
            }
        } else if bound && owner && !revoked {
            let tracked = OperationId::new(u128::from_be_bytes(frame[29..45].try_into().unwrap()))
                .and_then(|id| Tracked::new(&stored, trusted, id).ok());
            let lost = demo && action == 14;
            match (if lost { 3 } else { action }, tracked.as_ref()) {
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
                            Ok(_) if lost => 4,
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
