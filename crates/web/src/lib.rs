use quantumshield_core as corelib;
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub struct Recipient(corelib::Recipient);

#[wasm_bindgen]
impl Recipient {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Result<Recipient, JsError> {
        corelib::Recipient::generate()
            .map(Self)
            .map_err(|_| JsError::new("No se pudo generar la clave"))
    }
    #[wasm_bindgen(js_name = publicKey)]
    pub fn public_key(&self) -> Vec<u8> {
        self.0.public_key()
    }
    pub fn decrypt(&self, packet: &[u8]) -> Result<Vec<u8>, JsError> {
        self.0
            .decrypt(packet)
            .map_err(|_| JsError::new("Mensaje inválido o clave incorrecta"))
    }
}

#[wasm_bindgen]
pub fn encrypt(key: &[u8], message: &[u8]) -> Result<Vec<u8>, JsError> {
    corelib::encrypt(key, message)
        .map_err(|_| JsError::new("No se pudo cifrar. Revisa la clave y el tamaño"))
}
