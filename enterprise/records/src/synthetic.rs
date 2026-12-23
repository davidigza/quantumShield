//! In-process test provider. No persistence, recovery, remote service or hardware.
use super::*;
use std::sync::atomic::{AtomicU64, Ordering};

/// One fresh non-importable wrapping key per instance. The caller supplies
/// a policy check that can consult an external session or test credential.
pub struct Local<F> {
    tenant: [u8; 16],
    key: KeyRef,
    secret: Zeroizing<[u8; 32]>,
    next: AtomicU64,
    authorize: F,
}

pub use crate::policy::Operation;

impl<F: Fn(Operation, &Context) -> Result<(), Error>> Local<F> {
    pub fn new(tenant: [u8; 16], key: KeyRef, authorize: F) -> Result<Self, Error> {
        if tenant == [0; 16] || key.id == [0; 16] || key.version == 0 {
            return Err(Error::InvalidInput);
        }
        Ok(Self {
            tenant,
            key,
            secret: random()?,
            next: AtomicU64::new(0),
            authorize,
        })
    }

    fn check(&self, op: Operation, ctx: &Context) -> Result<(), Error> {
        ctx.validate()?;
        if self.key != ctx.key || self.tenant != ctx.tenant {
            return Err(Error::Denied);
        }
        (self.authorize)(op, ctx)
    }
}

impl<F: Fn(Operation, &Context) -> Result<(), Error>> KeyProvider for Local<F> {
    fn wrap(&self, ctx: &Context, key: &DataKey) -> Result<Vec<u8>, Error> {
        self.check(Operation::Wrap, ctx)?;
        let count = self
            .next
            .try_update(Ordering::Relaxed, Ordering::Relaxed, |n| n.checked_add(1))
            .map_err(|_| Error::Unavailable)?;
        let mut nonce = [0; 12];
        nonce[4..].copy_from_slice(&count.to_be_bytes());
        let mut bytes = Zeroizing::new(Vec::with_capacity(48));
        bytes.extend_from_slice(key.as_bytes());
        Aes256Gcm::new((&*self.secret).into())
            .encrypt_in_place(Nonce::from_slice(&nonce), &ctx.binding(), &mut *bytes)
            .map_err(|_| Error::Rejected)?;
        let mut output = nonce.to_vec();
        output.extend_from_slice(&bytes);
        Ok(output)
    }

    fn unwrap(&self, ctx: &Context, wrapped: &[u8]) -> Result<DataKey, Error> {
        self.check(Operation::Unwrap, ctx)?;
        if wrapped.len() != 60 {
            return Err(Error::Rejected);
        }
        let (nonce, ciphertext) = wrapped.split_at(12);
        let mut bytes = Zeroizing::new(ciphertext.to_vec());
        Aes256Gcm::new((&*self.secret).into())
            .decrypt_in_place(Nonce::from_slice(nonce), &ctx.binding(), &mut *bytes)
            .map_err(|_| Error::Rejected)?;
        let mut key = Zeroizing::new([0; 32]);
        key.copy_from_slice(&bytes);
        Ok(DataKey::from_provider(key))
    }
}

#[cfg(test)]
mod interop;
