#![forbid(unsafe_code)]
use quantumshield_core as corelib;
use wasm_bindgen::prelude::*;

#[cfg(feature = "qs01-demo")]
mod qs01;

/// Holds the decapsulation key in WASM until explicitly freed.
#[wasm_bindgen]
pub struct KemKey(corelib::kem::KeyPair);

#[wasm_bindgen]
impl KemKey {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Result<Self, JsError> {
        corelib::kem::KeyPair::generate()
            .map(Self)
            .map_err(|_| JsError::new("Entropy unavailable"))
    }
    #[wasm_bindgen(js_name = publicKey)]
    pub fn public_key(&self) -> Vec<u8> {
        self.0.public_key().to_vec()
    }

    pub fn decapsulate(&self, ct: &[u8]) -> Result<js_sys::Uint8Array, JsError> {
        self.0
            .decapsulate(ct)
            .map(|key| js_sys::Uint8Array::from(key.as_bytes()))
            .map_err(|_| JsError::new("Invalid ciphertext length"))
    }
}

/// Short-lived result. The SDK releases this after copying to JS.
#[wasm_bindgen]
pub struct Encapsulation {
    ct: [u8; corelib::kem::CIPHERTEXT_BYTES],
    secret: corelib::kem::SharedSecret,
}

#[wasm_bindgen]
impl Encapsulation {
    pub fn ciphertext(&self) -> Vec<u8> {
        self.ct.to_vec()
    }
    pub fn secret(&self) -> js_sys::Uint8Array {
        js_sys::Uint8Array::from(self.secret.as_bytes())
    }
}

#[wasm_bindgen]
pub fn encapsulate(ek: &[u8]) -> Result<Encapsulation, JsError> {
    let key =
        corelib::kem::PublicKey::try_from(ek).map_err(|_| JsError::new("Invalid public key"))?;
    let (ct, secret) = key
        .encapsulate()
        .map_err(|_| JsError::new("Entropy unavailable"))?;
    Ok(Encapsulation { ct, secret })
}
