//! ML-KEM-768 raw FIPS 203 encodings. Authenticate peer keys separately.
//! A shared secret is not a confirmation of peer identity or ciphertext validity.
use super::Error;
use ml_kem::{
    B32, Decapsulate, KeyExport, Seed, SharedKey,
    ml_kem_768::{Ciphertext, DecapsulationKey, EncapsulationKey},
};
use zeroize::Zeroizing;

/// Encoded public key length in bytes.
pub const PUBLIC_KEY_BYTES: usize = 1184;
/// Encapsulation length in bytes.
pub const CIPHERTEXT_BYTES: usize = 1088;

/// Secret bytes are erased on drop on a best-effort basis. Avoid copies.
pub struct SharedSecret(Zeroizing<SharedKey>);

impl SharedSecret {
    /// Borrow the 32-byte result for a reviewed protocol.
    pub fn as_bytes(&self) -> &[u8] {
        self.0.as_slice()
    }
}

/// Non-exportable ML-KEM-768 decapsulation key.
pub struct KeyPair(DecapsulationKey);

impl KeyPair {
    /// Generate a fresh pair or report entropy failure.
    pub fn generate() -> Result<Self, Error> {
        let mut seed = Zeroizing::new(Seed::default());
        getrandom::fill(seed.as_mut_slice()).map_err(|_| Error::Randomness)?;
        Ok(Self(DecapsulationKey::from_seed(*seed)))
    }

    /// Return the raw public encapsulation key.
    pub fn public_key(&self) -> [u8; PUBLIC_KEY_BYTES] {
        self.0.encapsulation_key().to_bytes().into()
    }

    /// Wrong lengths fail. A modified full-size ciphertext yields a secret
    /// via implicit rejection. Never use successful return as authentication.
    pub fn decapsulate(&self, bytes: &[u8]) -> Result<SharedSecret, Error> {
        let ct: &Ciphertext = bytes.try_into().map_err(|_| Error::InvalidMessage)?;
        Ok(SharedSecret(Zeroizing::new(self.0.decapsulate(ct))))
    }
}

/// Validated ML-KEM-768 encapsulation key. Its origin is the caller's responsibility.
pub struct PublicKey(EncapsulationKey);

impl TryFrom<&[u8]> for PublicKey {
    type Error = Error;
    fn try_from(bytes: &[u8]) -> Result<Self, Error> {
        EncapsulationKey::new(bytes.try_into().map_err(|_| Error::InvalidKey)?)
            .map(Self)
            .map_err(|_| Error::InvalidKey)
    }
}

impl PublicKey {
    /// Generate one fresh secret and the ciphertext to send to its recipient.
    pub fn encapsulate(&self) -> Result<([u8; CIPHERTEXT_BYTES], SharedSecret), Error> {
        let (ct, secret) = encapsulate_fresh(&self.0)?;
        Ok((ct.into(), SharedSecret(secret)))
    }
}

pub(super) fn encapsulate_fresh(
    key: &EncapsulationKey,
) -> Result<(Ciphertext, Zeroizing<SharedKey>), Error> {
    // Match the provider's 32-byte input while propagating OS/Web Crypto errors.
    let mut m = Zeroizing::new(B32::default());
    getrandom::fill(m.as_mut_slice()).map_err(|_| Error::Randomness)?;
    let (ct, secret) = key.encapsulate_deterministic(&m);
    Ok((ct, Zeroizing::new(secret)))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn agreement_and_implicit_rejection() {
        let pair = KeyPair::generate().unwrap();
        let key = PublicKey::try_from(pair.public_key().as_slice()).unwrap();
        let (mut ct, secret) = key.encapsulate().unwrap();
        assert_ne!(ct, key.encapsulate().unwrap().0);
        assert!(secret.as_bytes() == pair.decapsulate(&ct).unwrap().as_bytes());
        ct[0] ^= 1;
        let rejected = pair.decapsulate(&ct).unwrap();
        assert!(secret.as_bytes() != rejected.as_bytes());
        assert!(rejected.as_bytes() == pair.decapsulate(&ct).unwrap().as_bytes());
    }
    #[test]
    fn malformed() {
        let pair = KeyPair::generate().unwrap();
        for n in [0, 1087, 1089, 1183, 1184, 1185] {
            let input = vec![255; n];
            assert!(PublicKey::try_from(input.as_slice()).is_err());
            assert!(pair.decapsulate(&input).is_err());
        }
    }
}
