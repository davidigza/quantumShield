//! Experimental portable ML-KEM-768. See [`kem`].
#![forbid(unsafe_code)]

pub mod kem;

#[cfg(feature = "qs01-demo")]
mod qs01;
#[cfg(feature = "qs01-demo")]
pub use qs01::{MAX_MESSAGE, Recipient, encrypt};

/// Public failure categories. Ciphertext validity is never exposed by the KEM.
#[derive(Debug, PartialEq, Eq)]
pub enum Error {
    InvalidKey,
    InvalidMessage,
    Randomness,
    TooLarge,
}
