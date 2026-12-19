//! Local baseline. Use cargo run --release and compare only like environments.
#![forbid(unsafe_code)]
use quantumshield_core::kem::{KeyPair, PublicKey};
use std::{hint::black_box, time::Instant};

fn measure<T>(name: &str, operation: impl Fn() -> T) {
    for _ in 0..50 {
        black_box(operation());
    }
    let mut samples = [0; 500];
    for duration in &mut samples {
        let start = Instant::now();
        drop(black_box(operation()));
        *duration = start.elapsed().as_nanos();
    }
    samples.sort_unstable();
    println!("{name} ns p50={} p95={}", samples[249], samples[474]);
}
fn main() {
    let pair = KeyPair::generate().unwrap();
    let pk = pair.public_key();
    let (ct, sent) = PublicKey::try_from(pk.as_slice())
        .unwrap()
        .encapsulate()
        .unwrap();
    assert!(sent.as_bytes() == pair.decapsulate(&ct).unwrap().as_bytes());
    drop(sent);
    measure("keygen", || KeyPair::generate().unwrap());
    measure("parse+encap", || {
        PublicKey::try_from(pk.as_slice())
            .unwrap()
            .encapsulate()
            .unwrap()
    });
    measure("decap", || pair.decapsulate(&ct).unwrap());
}
