//! Experimental single-recipient encryption. Verify the recipient key out of band.
use aes_gcm::{
    Aes256Gcm, KeyInit, Nonce,
    aead::{Aead, Payload},
};
use ml_kem::{
    Decapsulate, Encapsulate, KeyExport,
    ml_kem_768::{Ciphertext, DecapsulationKey, EncapsulationKey},
};
use zeroize::Zeroizing;

const MAGIC: &[u8; 4] = b"QS01";
const KEM_END: usize = MAGIC.len() + 1088;
const HEADER: usize = KEM_END + 12;
const TAG: usize = 16;
pub const MAX_MESSAGE: usize = 16 * 1024 * 1024;

#[derive(Debug, PartialEq, Eq)]
pub enum Error {
    InvalidKey,
    InvalidMessage,
    Randomness,
    TooLarge,
}

pub struct Recipient(DecapsulationKey);

impl Recipient {
    pub fn generate() -> Result<Self, Error> {
        let mut seed = Zeroizing::new([0; 64]);
        getrandom::fill(&mut *seed).map_err(|_| Error::Randomness)?;
        Ok(Self(DecapsulationKey::from_seed((*seed).into())))
    }

    pub fn public_key(&self) -> Vec<u8> {
        self.0.encapsulation_key().to_bytes().to_vec()
    }

    pub fn decrypt(&self, packet: &[u8]) -> Result<Vec<u8>, Error> {
        if !(HEADER + TAG..=HEADER + TAG + MAX_MESSAGE).contains(&packet.len())
            || !packet.starts_with(MAGIC)
        {
            return Err(Error::InvalidMessage);
        }
        let ct = Ciphertext::try_from(&packet[MAGIC.len()..KEM_END])
            .map_err(|_| Error::InvalidMessage)?;
        let key = Zeroizing::new(self.0.decapsulate(&ct));
        let cipher =
            Aes256Gcm::new_from_slice(key.as_slice()).map_err(|_| Error::InvalidMessage)?;
        cipher
            .decrypt(
                Nonce::from_slice(&packet[KEM_END..HEADER]),
                Payload {
                    msg: &packet[HEADER..],
                    aad: &packet[..HEADER],
                },
            )
            .map_err(|_| Error::InvalidMessage)
    }
}

/// Each encapsulation supplies a fresh 256-bit AEAD key for one message.
pub fn encrypt(public_key: &[u8], message: &[u8]) -> Result<Vec<u8>, Error> {
    if message.len() > MAX_MESSAGE {
        return Err(Error::TooLarge);
    }
    let ek = EncapsulationKey::new(public_key.try_into().map_err(|_| Error::InvalidKey)?)
        .map_err(|_| Error::InvalidKey)?;
    let mut nonce = [0; 12];
    getrandom::fill(&mut nonce).map_err(|_| Error::Randomness)?;
    let (ct, key) = ek.encapsulate();
    let key = Zeroizing::new(key);
    let cipher = Aes256Gcm::new_from_slice(key.as_slice()).map_err(|_| Error::InvalidKey)?;
    let mut packet = Vec::with_capacity(HEADER + TAG + message.len());
    packet.extend_from_slice(MAGIC);
    packet.extend_from_slice(&ct);
    packet.extend_from_slice(&nonce);
    let body = cipher
        .encrypt(
            Nonce::from_slice(&nonce),
            Payload {
                msg: message,
                aad: &packet,
            },
        )
        .map_err(|_| Error::InvalidMessage)?;
    packet.extend(body);
    Ok(packet)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn roundtrip() {
        let r = Recipient::generate().unwrap();
        let pk = r.public_key();
        assert_eq!(pk.len(), 1184);
        for msg in [&b""[..], &[0, 255, 42], "¡Hola! 🔐".as_bytes()] {
            let ct = encrypt(&pk, msg).unwrap();
            assert_ne!(ct, encrypt(&pk, msg).unwrap());
            assert_eq!(r.decrypt(&ct).unwrap(), msg);
        }
    }

    #[test]
    fn rejects_invalid_inputs() {
        let r = Recipient::generate().unwrap();
        for bad in [&[][..], &[255; 1184]] {
            assert_eq!(encrypt(bad, b""), Err(Error::InvalidKey));
        }
        let mut ct = encrypt(&r.public_key(), b"test").unwrap();
        assert!(Recipient::generate().unwrap().decrypt(&ct).is_err());
        for i in [0, 4, KEM_END, HEADER, ct.len() - 1] {
            ct[i] ^= 1;
            assert_eq!(r.decrypt(&ct), Err(Error::InvalidMessage));
            ct[i] ^= 1;
        }
        for n in [0, HEADER, ct.len() - 1] {
            assert!(r.decrypt(&ct[..n]).is_err());
        }
    }
}
