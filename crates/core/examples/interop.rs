//! Test peer for tests/interop.mjs. Uses synthetic session data on local pipes only.
#![forbid(unsafe_code)]
use quantumshield_core::kem::{CIPHERTEXT_BYTES, KeyPair, PUBLIC_KEY_BYTES, PublicKey};
use sha2::{Digest, Sha256};
use std::io::{Read, Write, stdin, stdout};
use zeroize::Zeroizing;

fn main() -> std::io::Result<()> {
    let pair = KeyPair::generate().expect("entropy");
    let mut output = stdout().lock();
    let mut input = stdin().lock();
    output.write_all(&pair.public_key())?;
    output.flush()?;
    let mut peer = [0; PUBLIC_KEY_BYTES];
    input.read_exact(&mut peer)?;
    let (ct, expected) = PublicKey::try_from(peer.as_slice())
        .unwrap()
        .encapsulate()
        .unwrap();
    output.write_all(&ct)?;
    output.flush()?;
    // Only test digests cross the pipe. This is not protocol key confirmation.
    let mut response = [0; CIPHERTEXT_BYTES];
    input.read_exact(&mut response)?;
    let actual = pair.decapsulate(&response).unwrap();
    let mut digests = Zeroizing::new([0; 64]);
    input.read_exact(&mut *digests)?;
    assert!(Sha256::digest(expected.as_bytes()).as_slice() == &digests[..32]);
    assert!(Sha256::digest(actual.as_bytes()).as_slice() == &digests[32..]);
    Ok(())
}
