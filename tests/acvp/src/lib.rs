//! Test-only WASM harness. Never link the ACVP fixtures into the SDK.
#![forbid(unsafe_code)]

#[cfg(target_arch = "wasm32")]
#[path = "../../../crates/core/tests/acvp.rs"]
mod acvp;

#[cfg(target_arch = "wasm32")]
#[wasm_bindgen::prelude::wasm_bindgen]
pub fn run_vectors() {
    acvp::nist_acvp_768();
}
