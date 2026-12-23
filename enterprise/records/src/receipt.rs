//! Read-only reconciliation of lost acknowledgements using a bank-owned journal.
use super::{
    Context, Envelope, Error,
    transaction::{AtomicStore, CommitError},
};
use std::num::NonZeroU128;

/// Opaque, independently allocated ID for one submission. Never reuse an ID.
/// This identifier grants no authority.
pub type OperationId = NonZeroU128;

#[derive(Clone, Copy)]
pub struct Receipt {
    pub operation: OperationId,
    pub committed: Context,
}

/// Bind the implementation to an authenticated principal and trusted record scope.
/// Check authorization on every call, including lookups after a session change.
/// Atomically enforce operation uniqueness, compare the complete prior context,
/// and persist the envelope, new context and immutable receipt together.
/// Reject duplicate submissions even if the request body differs.
/// Preserve uniqueness across recovery and receipt expiry. A missing receipt
/// means the outcome remains unknown. Never infer an abort from absence.
pub trait Journal {
    fn commit_once(
        &self,
        expected: Option<Context>,
        receipt: Receipt,
        encrypted: Envelope,
    ) -> Result<(), CommitError>;
    fn lookup(&self, operation: OperationId) -> Result<Option<Receipt>, Error>;
}

/// Supply this handle as the store when preparing a Change. The trusted scope
/// identifies a record across revisions and key generations. Use a fresh handle
/// for each submission. Reconciliation never calls a provider or writes data.
pub struct Tracked<'a> {
    journal: &'a dyn Journal,
    scope: Context,
    operation: OperationId,
}

impl<'a> Tracked<'a> {
    pub fn new(
        journal: &'a dyn Journal,
        scope: Context,
        operation: OperationId,
    ) -> Result<Self, Error> {
        scope.validate()?;
        Ok(Self {
            journal,
            scope,
            operation,
        })
    }

    fn matches(&self, ctx: &Context) -> bool {
        ctx.tenant == self.scope.tenant
            && ctx.record == self.scope.record
            && ctx.purpose == self.scope.purpose
    }

    /// Return the historical committed revision or None if still indeterminate.
    pub fn revision(&self) -> Result<Option<u64>, Error> {
        let Some(receipt) = self.journal.lookup(self.operation)? else {
            return Ok(None);
        };
        if receipt.operation != self.operation
            || !self.matches(&receipt.committed)
            || receipt.committed.validate().is_err()
        {
            return Err(Error::Rejected);
        }
        Ok(Some(receipt.committed.revision))
    }
}

impl AtomicStore for Tracked<'_> {
    fn compare_exchange(
        &self,
        expected: Option<Context>,
        next: Context,
        encrypted: Envelope,
    ) -> Result<(), CommitError> {
        if !self.matches(&next) || expected.is_some_and(|ctx| !self.matches(&ctx)) {
            return Err(CommitError::Denied);
        }
        self.journal.commit_once(
            expected,
            Receipt {
                operation: self.operation,
                committed: next,
            },
            encrypted,
        )
    }
}

/// The exact historical transition retained by the authorized journal.
#[derive(Clone, Copy, PartialEq, Eq)]
pub struct RotationReceipt {
    pub operation: OperationId,
    pub expected: Context,
    pub committed: Context,
}

/// Session-bound rotation storage. Apply the same authorization and uniqueness
/// rules as Journal, including across ordinary writes and rotations.
pub trait RotationJournal {
    /// Authorize both generations and return an independently trusted, bounded
    /// source as required by RotationStore. Release locks before returning.
    fn source(&self, expected: Context, next: Context) -> Result<(Context, Envelope), Error>;

    /// Reauthorize, compare the full expected context and exact source bytes,
    /// enforce operation uniqueness and install the new record and immutable
    /// rotation receipt in one durable transaction.
    fn rotate_once(
        &self,
        source: &Envelope,
        receipt: RotationReceipt,
        encrypted: Envelope,
    ) -> Result<(), CommitError>;

    /// Reauthorize under the current session. Return only rotation receipts
    /// for the authenticated principal and record. Absence is indeterminate.
    fn lookup_rotation(&self, operation: OperationId) -> Result<Option<RotationReceipt>, Error>;
}

/// Bind a single rotation attempt to the host's independently retained intent.
/// To reconcile after reconnecting, reconstruct with the original trusted
/// context, destination version and operation ID, then call confirmed only.
pub struct TrackedRotation<'a> {
    journal: &'a dyn RotationJournal,
    receipt: RotationReceipt,
}

impl<'a> TrackedRotation<'a> {
    pub fn new(
        journal: &'a dyn RotationJournal,
        expected: Context,
        next_version: u32,
        operation: OperationId,
    ) -> Result<Self, Error> {
        let committed = super::rotation_target(&expected, next_version)?;
        Ok(Self {
            journal,
            receipt: RotationReceipt {
                expected,
                operation,
                committed,
            },
        })
    }

    /// The historical destination, never proof that it is still current.
    /// None means unknown. Do not retry the write automatically.
    pub fn confirmed(&self) -> Result<Option<Context>, Error> {
        let Some(found) = self.journal.lookup_rotation(self.receipt.operation)? else {
            return Ok(None);
        };
        if found != self.receipt {
            return Err(Error::Rejected);
        }
        Ok(Some(found.committed))
    }
}

impl super::transaction::RotationStore for TrackedRotation<'_> {
    fn source(&self, expected: Context, next: Context) -> Result<(Context, Envelope), Error> {
        if expected != self.receipt.expected || next != self.receipt.committed {
            return Err(Error::Denied);
        }
        self.journal.source(expected, next)
    }

    fn commit_rotation(
        &self,
        expected: Context,
        source: &Envelope,
        next: Context,
        encrypted: Envelope,
    ) -> Result<(), CommitError> {
        if expected != self.receipt.expected || next != self.receipt.committed {
            return Err(CommitError::Denied);
        }
        self.journal.rotate_once(source, self.receipt, encrypted)
    }
}
