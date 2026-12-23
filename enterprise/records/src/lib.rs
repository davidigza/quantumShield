//! Private experiment for synthetic data. The authenticated host supplies the
//! expected context independently of storage and authorizes every operation.
#![forbid(unsafe_code)]
use aes_gcm::{Aes256Gcm, KeyInit, Nonce, aead::AeadInPlace};
use zeroize::Zeroizing;

pub const MAX_RECORD: usize = 1 << 20;
pub const MAX_WRAPPED: usize = 4096;
const TAG: usize = 16;

/// Transient provider boundary. Intentionally omits Debug, Display and Clone.
pub struct DataKey(Zeroizing<[u8; 32]>);

impl DataKey {
    /// Transfer custody of an unwrapped data key from the trusted provider.
    pub fn from_provider(bytes: Zeroizing<[u8; 32]>) -> Self {
        Self(bytes)
    }

    /// Borrow only for an authorized wrapping operation.
    pub fn as_bytes(&self) -> &[u8; 32] {
        &self.0
    }
}

/// Do not log, serialize or retain the borrowed cleartext.
pub struct Plaintext(Zeroizing<Vec<u8>>);

impl Plaintext {
    pub fn as_slice(&self) -> &[u8] {
        &self.0
    }
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Error {
    InvalidInput,
    Denied,
    Unavailable,
    Entropy,
    Rejected,
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub struct KeyRef {
    pub id: [u8; 16],
    pub version: u32,
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub struct Context {
    pub tenant: [u8; 16],
    pub record: [u8; 16],
    pub purpose: u32,
    pub revision: u64,
    pub key: KeyRef,
}

impl Context {
    fn validate(&self) -> Result<(), Error> {
        if self.tenant == [0; 16]
            || self.record == [0; 16]
            || self.purpose == 0
            || self.revision == 0
            || self.key.id == [0; 16]
            || self.key.version == 0
        {
            return Err(Error::InvalidInput);
        }
        Ok(())
    }

    /// Fixed-width, non-secret binding for the wrapping provider. No credentials.
    pub fn binding(&self) -> Vec<u8> {
        let mut bytes = b"QuantumShield/records/v1/A256GCM/".to_vec();
        bytes.extend(self.tenant);
        bytes.extend(self.record);
        bytes.extend(self.purpose.to_be_bytes());
        bytes.extend(self.revision.to_be_bytes());
        bytes.extend(self.key.id);
        bytes.extend(self.key.version.to_be_bytes());
        bytes
    }

    fn aad(&self, wrapped: &[u8]) -> Vec<u8> {
        let mut bytes = self.binding();
        bytes.extend(b"/content/");
        bytes.extend(wrapped);
        bytes
    }
}

/// Implement this inside the trusted backend. Keep workload credentials in
/// the adapter. Enforce rights, exact key version and authenticated binding
/// on each call. Never select a provider or key from untrusted wrapped bytes.
pub trait KeyProvider {
    fn wrap(&self, context: &Context, key: &DataKey) -> Result<Vec<u8>, Error>;
    fn unwrap(&self, context: &Context, wrapped: &[u8]) -> Result<DataKey, Error>;
}

/// Typed storage columns for the experiment. No stable wire format.
/// Limit field sizes before allocating from external storage.
#[derive(Clone, PartialEq, Eq)]
pub struct Envelope {
    pub wrapped: Vec<u8>,
    pub nonce: [u8; 12],
    pub ciphertext: Vec<u8>,
}

impl Envelope {
    /// Check all borrowed database fields before allocating either owned vector.
    /// The host must also bound the database driver's buffers. This only checks
    /// lengths. Use an authorized read to authenticate the contents and context.
    pub fn from_columns(wrapped: &[u8], nonce: &[u8], ciphertext: &[u8]) -> Result<Self, Error> {
        Self::check_lengths(wrapped.len(), ciphertext.len())?;
        let nonce = nonce.try_into().map_err(|_| Error::Rejected)?;
        Ok(Self {
            wrapped: wrapped.to_vec(),
            nonce,
            ciphertext: ciphertext.to_vec(),
        })
    }

    fn validate_bounds(&self) -> Result<(), Error> {
        Self::check_lengths(self.wrapped.len(), self.ciphertext.len())
    }

    fn check_lengths(wrapped: usize, ciphertext: usize) -> Result<(), Error> {
        if !(1..=MAX_WRAPPED).contains(&wrapped)
            || !(TAG + 1..=MAX_RECORD + TAG).contains(&ciphertext)
        {
            return Err(Error::Rejected);
        }
        Ok(())
    }
}

fn random<const N: usize>() -> Result<Zeroizing<[u8; N]>, Error> {
    let mut bytes = Zeroizing::new([0; N]);
    getrandom::fill(bytes.as_mut()).map_err(|_| Error::Entropy)?;
    Ok(bytes)
}

pub fn encrypt(
    provider: &dyn KeyProvider,
    context: &Context,
    input: &[u8],
) -> Result<Envelope, Error> {
    context.validate()?;
    if !(1..=MAX_RECORD).contains(&input.len()) {
        return Err(Error::InvalidInput);
    }
    let key = DataKey(random::<32>()?);
    let nonce = *random::<12>()?;
    let wrapped = provider.wrap(context, &key)?;
    if !(1..=MAX_WRAPPED).contains(&wrapped.len()) {
        return Err(Error::Rejected);
    }
    let cipher = Aes256Gcm::new(key.as_bytes().into());
    let mut buffer = Zeroizing::new(Vec::with_capacity(input.len() + TAG));
    buffer.extend_from_slice(input);
    cipher
        .encrypt_in_place(
            Nonce::from_slice(&nonce),
            &context.aad(&wrapped),
            &mut *buffer,
        )
        .map_err(|_| Error::Rejected)?;
    Ok(Envelope {
        wrapped,
        nonce,
        ciphertext: std::mem::take(&mut *buffer),
    })
}

pub fn decrypt(
    provider: &dyn KeyProvider,
    context: &Context,
    record: &Envelope,
) -> Result<Plaintext, Error> {
    context.validate()?;
    record.validate_bounds()?;
    let key = provider.unwrap(context, &record.wrapped)?;
    let cipher = Aes256Gcm::new(key.as_bytes().into());
    let mut buffer = Zeroizing::new(record.ciphertext.clone());
    cipher
        .decrypt_in_place(
            Nonce::from_slice(&record.nonce),
            &context.aad(&record.wrapped),
            &mut *buffer,
        )
        .map_err(|_| Error::Rejected)?;
    Ok(Plaintext(buffer))
}

#[cfg(feature = "synthetic")]
pub mod synthetic;

fn rotation_target(trusted: &Context, next_version: u32) -> Result<Context, Error> {
    trusted.validate()?;
    if next_version <= trusted.key.version {
        return Err(Error::InvalidInput);
    }
    let mut next = *trusted;
    next.key.version = next_version;
    next.revision = trusted.revision.checked_add(1).ok_or(Error::InvalidInput)?;
    Ok(next)
}

/// Low-level preparation for an already verified committed snapshot.
/// This does not establish which valid candidate was committed. Prefer
/// [transaction::Change::rotate] for storage-backed migration. The bank
/// must authorize migration and atomically compare and advance the revision
/// before retiring the old generation. Only same-purpose rotation is supported.
pub fn prepare_rotation(
    previous: &dyn KeyProvider,
    current: &dyn KeyProvider,
    trusted: &Context,
    record: &Envelope,
    next_version: u32,
) -> Result<(Context, Envelope), Error> {
    let next = rotation_target(trusted, next_version)?;
    let candidate = migrate(previous, current, trusted, record, &next)?;
    Ok((next, candidate))
}

fn migrate(
    previous: &dyn KeyProvider,
    current: &dyn KeyProvider,
    trusted: &Context,
    record: &Envelope,
    next: &Context,
) -> Result<Envelope, Error> {
    let clear = decrypt(previous, trusted, record)?;
    encrypt(current, next, clear.as_slice())
}

pub mod kms;
pub mod policy;
pub mod receipt;
pub mod transaction;
