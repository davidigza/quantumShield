//! Adapter for a bank client that authenticates both the wrapping context and
//! the identity of the resource used. No network or credential discovery here.
use super::policy::Operation;
use super::{Context, DataKey, Error, KeyProvider, KeyRef, MAX_WRAPPED};
use zeroize::Zeroizing;

/// The client must bound the response before allocating. Provide the resource
/// identity confirmed by the service, never a copy of the requested identity.
/// Keep clear response bytes in zeroizing storage, including on failure.
pub struct Reply {
    pub resource: String,
    pub bytes: Zeroizing<Vec<u8>>,
}

/// Implement inside the trusted backend. Pin the service and algorithm, enforce
/// workload authorization on every call, authenticate the exact binding and
/// disable fallback. Reject ambiguous identities and unsupported key types.
/// Enforce deadlines, response limits and redacted errors in the client.
/// The client is trusted with plaintext data keys and must protect all copies.
pub trait Client {
    /// Return authenticated ciphertext with its protection overhead included.
    fn wrap(&self, resource: &str, binding: &[u8], key: &[u8; 32]) -> Result<Reply, Error>;

    /// Return a data key only after authenticating the ciphertext and binding.
    fn unwrap(&self, resource: &str, binding: &[u8], wrapped: &[u8]) -> Result<Reply, Error>;
}

/// A bank-issued client bound to one immutable workload identity, credential
/// generation and operation. Keep credentials inside the bank client. Enforce
/// that binding at dispatch as well as in the checks surrounding the call.
pub trait ClientLease: Client {
    /// Reject expiry, revocation or replacement. Never refresh this lease in
    /// place. Fail closed if the bank cannot determine current authority.
    fn check_current(&self) -> Result<(), Error>;
}

/// Supply an authenticated client for each call to [Pinned]. The bank owns
/// credential renewal and deadlines. Acquisition must preserve the configured
/// account, service and workload across renewals. Do not retry a submitted call.
/// Keep [super::policy::Guarded] for the independent end-user authorization.
///
/// ```
/// use quantumshield_records::{Context, Error, KeyProvider};
/// use quantumshield_records::kms::{ClientLease, Leased, Pinned};
/// use quantumshield_records::policy::{Guarded, Operation, Policy};
///
/// fn session<C: ClientLease, P: Policy>(
///     acquire: impl Fn(Operation) -> Result<C, Error>,
///     policy: P, trusted: &Context, resource: String,
/// ) -> Result<impl KeyProvider, Error> {
///     let client = Leased::new(acquire);
///     let pinned = Pinned::new(client, trusted.tenant, trusted.key, resource)?;
///     Ok(Guarded::new(pinned, policy))
/// }
/// ```
pub struct Leased<F> {
    acquire: F,
}

impl<F, C> Leased<F>
where
    F: Fn(Operation) -> Result<C, Error>,
    C: ClientLease,
{
    pub fn new(acquire: F) -> Self {
        Self { acquire }
    }

    fn perform(
        &self,
        op: Operation,
        call: impl FnOnce(&C) -> Result<Reply, Error>,
    ) -> Result<Reply, Error> {
        let client = (self.acquire)(op)?;
        client.check_current()?;
        let reply = call(&client)?;
        // A superseded lease must not release a successful reply. Dropping
        // Reply also drops its zeroizing buffer while the lease is still held.
        client.check_current()?;
        Ok(reply)
    }
}

impl<F, C> Client for Leased<F>
where
    F: Fn(Operation) -> Result<C, Error>,
    C: ClientLease,
{
    fn wrap(&self, resource: &str, binding: &[u8], key: &[u8; 32]) -> Result<Reply, Error> {
        self.perform(Operation::Wrap, |client| {
            client.wrap(resource, binding, key)
        })
    }

    fn unwrap(&self, resource: &str, binding: &[u8], wrapped: &[u8]) -> Result<Reply, Error> {
        self.perform(Operation::Unwrap, |client| {
            client.unwrap(resource, binding, wrapped)
        })
    }
}

/// A single logical generation, bound by trusted host configuration.
/// Use a separate instance per generation. Apply the bank's record and
/// principal policy with [super::policy::Guarded] before exposing this provider.
///
/// ```
/// use quantumshield_records::{Context, Error, KeyProvider};
/// use quantumshield_records::kms::{Client, Pinned};
/// use quantumshield_records::policy::{Guarded, Policy};
///
/// fn session<C: Client, P: Policy>(
///     authenticated: C, policy: P, trusted: &Context, resource: String,
/// ) -> Result<impl KeyProvider, Error> {
///     let provider = Pinned::new(authenticated, trusted.tenant, trusted.key, resource)?;
///     Ok(Guarded::new(provider, policy))
/// }
/// ```
pub struct Pinned<C> {
    client: C,
    tenant: [u8; 16],
    key: KeyRef,
    resource: String,
}

impl<C: Client> Pinned<C> {
    /// Supply a canonical immutable resource identifier from the bank.
    /// The client must validate service-specific syntax and reject mutable aliases.
    pub fn new(client: C, tenant: [u8; 16], key: KeyRef, resource: String) -> Result<Self, Error> {
        if tenant == [0; 16]
            || key.id == [0; 16]
            || key.version == 0
            || resource.is_empty()
            || resource.len() > 4096
            || !resource.bytes().all(|b| b.is_ascii_graphic())
        {
            return Err(Error::InvalidInput);
        }
        Ok(Self {
            client,
            tenant,
            key,
            resource,
        })
    }

    fn check(&self, ctx: &Context) -> Result<(), Error> {
        ctx.validate()?;
        if ctx.tenant != self.tenant || ctx.key != self.key {
            return Err(Error::Denied);
        }
        Ok(())
    }
}

// This profile requires a self-contained authenticated blob with overhead.
// Reject a response consisting only of a raw 32-byte key.
fn valid_blob(bytes: &[u8]) -> bool {
    (33..=MAX_WRAPPED).contains(&bytes.len())
}

impl<C: Client> KeyProvider for Pinned<C> {
    fn wrap(&self, ctx: &Context, key: &DataKey) -> Result<Vec<u8>, Error> {
        self.check(ctx)?;
        let reply = self
            .client
            .wrap(&self.resource, &ctx.binding(), key.as_bytes())?;
        if reply.resource != self.resource || !valid_blob(&reply.bytes) {
            return Err(Error::Rejected);
        }
        // Keep the client's allocation and any spare capacity inside Zeroizing.
        Ok(reply.bytes.to_vec())
    }

    fn unwrap(&self, ctx: &Context, wrapped: &[u8]) -> Result<DataKey, Error> {
        self.check(ctx)?;
        if !valid_blob(wrapped) {
            return Err(Error::Rejected);
        }
        let reply = self
            .client
            .unwrap(&self.resource, &ctx.binding(), wrapped)?;
        if reply.resource != self.resource || reply.bytes.len() != 32 {
            return Err(Error::Rejected);
        }
        let mut key = Zeroizing::new([0; 32]);
        key.copy_from_slice(&reply.bytes);
        Ok(DataKey::from_provider(key))
    }
}
