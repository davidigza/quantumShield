//! Optional native guard for bank-owned providers. No credentials in event data.
use super::{Context, DataKey, Error, KeyProvider, MAX_WRAPPED};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Operation {
    Wrap,
    Unwrap,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Outcome {
    Allowed,
    Denied,
    Failed,
}

/// Bind the authenticated principal and session generation inside the host.
/// Reject an expired or replaced session. Authorization must be repeatable.
pub trait Policy {
    fn authorize(&self, operation: Operation, context: &Context) -> Result<(), Error>;

    /// Confirm receipt or fail closed. Reports provider-level outcomes only.
    /// A successful call can still be suppressed by the final authorization check.
    fn observe(&self, operation: Operation, outcome: Outcome) -> Result<(), Error>;
}

pub struct Guarded<P, A> {
    provider: P,
    policy: A,
}

impl<P: KeyProvider, A: Policy> Guarded<P, A> {
    pub fn new(provider: P, policy: A) -> Self {
        Self { provider, policy }
    }

    fn perform<T>(
        &self,
        op: Operation,
        ctx: &Context,
        call: impl FnOnce() -> Result<T, Error>,
    ) -> Result<T, Error> {
        ctx.validate()?;
        let result = self
            .policy
            .authorize(op, ctx)
            .and_then(|()| call())
            .and_then(|value| {
                self.policy.authorize(op, ctx)?;
                Ok(value)
            });
        let outcome = match &result {
            Ok(_) => Outcome::Allowed,
            Err(Error::Denied) => Outcome::Denied,
            Err(_) => Outcome::Failed,
        };
        self.policy
            .observe(op, outcome)
            .map_err(|_| Error::Unavailable)?;
        // The observer can block while the session expires or is revoked.
        // Preserve earlier failures and never repeat the provider call or event.
        let value = result?;
        self.policy.authorize(op, ctx)?;
        Ok(value)
    }
}

impl<P: KeyProvider, A: Policy> KeyProvider for Guarded<P, A> {
    fn wrap(&self, ctx: &Context, key: &DataKey) -> Result<Vec<u8>, Error> {
        self.perform(Operation::Wrap, ctx, || {
            let bytes = self.provider.wrap(ctx, key)?;
            if !(1..=MAX_WRAPPED).contains(&bytes.len()) {
                return Err(Error::Rejected);
            }
            Ok(bytes)
        })
    }

    fn unwrap(&self, ctx: &Context, wrapped: &[u8]) -> Result<DataKey, Error> {
        if !(1..=MAX_WRAPPED).contains(&wrapped.len()) {
            return Err(Error::Rejected);
        }
        self.perform(Operation::Unwrap, ctx, || {
            self.provider.unwrap(ctx, wrapped)
        })
    }
}
