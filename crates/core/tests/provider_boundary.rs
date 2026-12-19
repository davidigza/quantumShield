//! Native API compatibility with the RustCrypto ml-kem version in Cargo.lock.
//! Only the provider receives synthetic counting bytes. Core calls use host entropy.
use ml_kem::{
    B32, Decapsulate, KeyExport, Seed,
    ml_kem_768::{Ciphertext, DecapsulationKey, EncapsulationKey},
};
use quantumshield_core::{
    Error,
    kem::{CIPHERTEXT_BYTES, KeyPair, PUBLIC_KEY_BYTES, PublicKey},
};
use zeroize::Zeroizing;

#[test]
fn core_encapsulates_for_provider() {
    let seed: [u8; 64] = std::array::from_fn(|i| i as u8);
    let receiver = DecapsulationKey::from_seed(Seed::from(seed));
    let encoded = receiver.encapsulation_key().to_bytes();
    assert_eq!(encoded.len(), PUBLIC_KEY_BYTES);

    // Keep the length and the rest of the key intact while corrupting the first pair.
    let mut malformed = encoded;
    malformed[..3].fill(0xff);
    assert!(EncapsulationKey::new(&malformed).is_err());
    assert!(matches!(
        PublicKey::try_from(malformed.as_slice()),
        Err(Error::InvalidKey)
    ));

    let key = PublicKey::try_from(encoded.as_slice()).unwrap();
    let (bytes, sent) = key.encapsulate().unwrap();
    let ciphertext: &Ciphertext = bytes.as_slice().try_into().unwrap();
    let received = Zeroizing::new(receiver.decapsulate(ciphertext));
    assert!(sent.as_bytes() == received.as_slice());
}

#[test]
fn provider_encapsulates_for_core() {
    let receiver = KeyPair::generate().unwrap();
    let encoded = receiver.public_key();
    let key = EncapsulationKey::new(encoded.as_slice().try_into().unwrap()).unwrap();
    assert_eq!(key.to_bytes().as_slice(), encoded);

    let input: [u8; 32] = std::array::from_fn(|i| 0x80 + i as u8);
    let (ciphertext, sent) = key.encapsulate_deterministic(&B32::from(input));
    let sent = Zeroizing::new(sent);
    assert_eq!(ciphertext.len(), CIPHERTEXT_BYTES);

    let mut framed = ciphertext.to_vec();
    framed.push(0);
    assert!(matches!(
        receiver.decapsulate(&framed),
        Err(Error::InvalidMessage)
    ));
    let received = receiver.decapsulate(&framed[..CIPHERTEXT_BYTES]).unwrap();
    assert!(sent.as_slice() == received.as_bytes());
}
