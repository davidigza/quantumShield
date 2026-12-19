//! Test peer for tests/interop.mjs. Uses synthetic session data on local pipes only.
#![forbid(unsafe_code)]
use quantumshield_core::kem::{CIPHERTEXT_BYTES, KeyPair, PUBLIC_KEY_BYTES, PublicKey};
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
    // The test driver supplies both ephemeral secrets for comparison. Never print them.
    let mut response = [0; CIPHERTEXT_BYTES];
    input.read_exact(&mut response)?;
    let actual = pair.decapsulate(&response).unwrap();
    let mut secrets = Zeroizing::new([0; 64]);
    input.read_exact(&mut *secrets)?;
    assert!(expected.as_bytes() == &secrets[..32]);
    assert!(actual.as_bytes() == &secrets[32..]);
    Ok(())
}
