//! Single-use candidates for an authenticated host's atomic storage boundary.
//! The caller supplies authoritative contexts independently of record storage.
use super::{Context, Envelope, Error, KeyProvider, decrypt, encrypt, migrate, rotation_target};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum CommitError {
    /// Authorization failed before any change.
    Denied,
    /// The record no longer matches the complete expected context.
    Conflict,
    /// The host knows the transaction did not commit.
    Aborted,
    /// Acknowledgement was lost. Reconcile against trusted state before retrying.
    Indeterminate,
}

/// Implement on a host handle bound to one principal and session generation.
/// Reauthorize the transition and compare the entire expected context inside
/// the same transaction that stores the ciphertext and advances trusted state.
/// None requires a never-used identity. Prevent recreation after deletion.
/// Report success only after durable commit. Never infer abort from a timeout.
pub trait AtomicStore {
    fn compare_exchange(
        &self,
        expected: Option<Context>,
        next: Context,
        encrypted: Envelope,
    ) -> Result<(), CommitError>;
}

/// Bind both operations to the same authenticated session. Authorize the old
/// read and new write before returning a bounded, independently trusted source.
/// Release storage locks before returning. During commit, reauthorize and compare
/// both the entire prior context and exact source envelope inside the transaction
/// that advances the revision. Reject mismatches without updating storage.
pub trait RotationStore {
    fn source(&self, expected: Context, next: Context) -> Result<(Context, Envelope), Error>;
    fn commit_rotation(
        &self,
        expected: Context,
        source: &Envelope,
        next: Context,
        encrypted: Envelope,
    ) -> Result<(), CommitError>;
}

/// One migration bound to its original committed ciphertext and store.
#[must_use = "commit the rotation once or explicitly discard it"]
pub struct Rotation<'a> {
    store: &'a dyn RotationStore,
    expected: Context,
    source: Envelope,
    next: Context,
    encrypted: Envelope,
}

impl Rotation<'_> {
    pub fn commit(self) -> Result<Context, CommitError> {
        self.store
            .commit_rotation(self.expected, &self.source, self.next, self.encrypted)?;
        Ok(self.next)
    }
}

/// Supplied only by the authenticated host after authorizing the request.
pub enum TrustedState {
    /// An unused identity and its initial context. Excludes tombstones.
    Vacant(Context),
    Present(Context),
}

/// Required client intent. Reject absent or malformed fields before construction.
pub enum Precondition {
    Create,
    Match(std::num::NonZeroU64),
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PrepareError {
    Conflict,
    Failed(Error),
}

/// A prepared change carries no plaintext. It cannot be redirected to a
/// different store at commit time. Dropping it leaves storage unchanged.
#[must_use = "commit the change once or explicitly discard it"]
pub struct Change<'a> {
    store: &'a dyn AtomicStore,
    expected: Option<Context>,
    next: Context,
    encrypted: Envelope,
}

impl<'a> Change<'a> {
    /// Compare client intent with the host's snapshot before any key operation.
    /// The store must still check the complete context at commit time.
    pub fn conditional(
        store: &'a dyn AtomicStore,
        provider: &dyn KeyProvider,
        trusted: TrustedState,
        requested: Precondition,
        input: &[u8],
    ) -> Result<Self, PrepareError> {
        match (trusted, requested) {
            (TrustedState::Vacant(first), Precondition::Create) => {
                Self::create(store, provider, first, input)
            }
            (TrustedState::Present(ctx), Precondition::Match(rev)) if ctx.revision == rev.get() => {
                Self::replace(store, provider, ctx, input)
            }
            _ => return Err(PrepareError::Conflict),
        }
        .map_err(PrepareError::Failed)
    }

    /// Provision a new record at revision one.
    pub fn create(
        store: &'a dyn AtomicStore,
        provider: &dyn KeyProvider,
        first: Context,
        input: &[u8],
    ) -> Result<Self, Error> {
        if first.revision != 1 {
            return Err(Error::InvalidInput);
        }
        Ok(Self {
            store,
            expected: None,
            next: first,
            encrypted: encrypt(provider, &first, input)?,
        })
    }

    /// Keep the trusted key generation and advance exactly one revision.
    pub fn replace(
        store: &'a dyn AtomicStore,
        provider: &dyn KeyProvider,
        expected: Context,
        input: &[u8],
    ) -> Result<Self, Error> {
        expected.validate()?;
        let mut next = expected;
        next.revision = expected
            .revision
            .checked_add(1)
            .ok_or(Error::InvalidInput)?;
        Ok(Self {
            store,
            expected: Some(expected),
            next,
            encrypted: encrypt(provider, &next, input)?,
        })
    }

    /// Reject alternate valid candidates before either provider is called.
    pub fn rotate(
        store: &'a dyn RotationStore,
        previous: &dyn KeyProvider,
        current: &dyn KeyProvider,
        expected: Context,
        record: &Envelope,
        next_version: u32,
    ) -> Result<Rotation<'a>, Error> {
        let next = rotation_target(&expected, next_version)?;
        record.validate_bounds()?;
        let (context, source) = store.source(expected, next)?;
        if context != expected || &source != record {
            return Err(Error::Denied);
        }
        let encrypted = migrate(previous, current, &expected, &source, &next)?;
        Ok(Rotation {
            store,
            expected,
            source,
            next,
            encrypted,
        })
    }

    /// Return the committed context only after host acknowledgement.
    /// No implicit retry, including when the outcome is indeterminate.
    pub fn commit(self) -> Result<Context, CommitError> {
        self.store
            .compare_exchange(self.expected, self.next, self.encrypted)?;
        Ok(self.next)
    }
}

/// Authenticate a record and deliver its contents only under a current host permit.
///
/// On each call, `acquire` must authorize the same principal and session generation
/// and return the authoritative context plus a guard protecting that decision
/// against concurrent updates and revocation. Never derive it from the envelope.
/// The first permit is released before key operations. The second remains held
/// through the synchronous handoff. Keep the callback short and avoid reentering
/// the protected store. The host owns any copies it makes and downstream delivery.
///
/// Reject malformed field lengths before acquiring the first permit.
/// A mismatched context is denied without revealing which field changed.
pub fn read_current<G, T>(
    provider: &dyn KeyProvider,
    expected: &Context,
    record: &Envelope,
    mut acquire: impl FnMut() -> Result<(Context, G), Error>,
    deliver: impl FnOnce(&[u8]) -> T,
) -> Result<T, Error> {
    expected.validate()?;
    record.validate_bounds()?;
    let mut checked = || {
        let (current, permit) = acquire()?;
        if current != *expected {
            return Err(Error::Denied);
        }
        Ok(permit)
    };
    drop(checked()?);
    let clear = decrypt(provider, expected, record)?;
    let _permit = checked()?;
    Ok(deliver(clear.as_slice()))
}

/// Check the exact winning envelope as well as its context before key access
/// and again before delivery. Use when multiple valid candidates may share a
/// revision. Each authorized permit must dereference to the independently
/// trusted committed bytes and protect that decision through the handoff.
/// Looking up the candidate itself in untrusted storage provides no assurance.
/// The host must bound both records before loading them. See [read_current].
pub fn read_committed<G, T>(
    provider: &dyn KeyProvider,
    expected: &Context,
    record: &Envelope,
    mut acquire: impl FnMut() -> Result<(Context, G), Error>,
    deliver: impl FnOnce(&[u8]) -> T,
) -> Result<T, Error>
where
    G: std::ops::Deref<Target = Envelope>,
{
    read_current(
        provider,
        expected,
        record,
        || {
            let (current, permit) = acquire()?;
            if current != *expected || &*permit != record {
                return Err(Error::Denied);
            }
            Ok((current, permit))
        },
        deliver,
    )
}
