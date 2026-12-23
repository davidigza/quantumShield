# QuantumShield architecture

## Enterprise records

[ADR 5](docs/decisions/0005-product.md) prioritizes a shared Rust core for browser WASM and native backends. [ADR 3](docs/decisions/0003-enterprise.md) defines the banking custody boundary. The bank's trusted application authenticates, chooses policy and supplies the expected record context. A native provider controls wrap and unwrap under institution-managed keys. The database holds ciphertext and protected data keys. Only authorized applications receive plaintext after authentication of the complete record. Keep the web transport, provider and storage independently replaceable. No enterprise code is bundled in RC3.

## Portable KEM architecture

The caller selects ML-KEM-768 explicitly. The Rust core owns validation, entropy and the decapsulation key. The web crate translates binary values and opaque key handles. The ESM SDK owns initialization, input bounds and disposal. Browser, worker and Node run the same WASM module. Node crypto is only an independent test peer. Platform entropy comes from getrandom via the OS or Web Crypto on bare wasm32. No remote service or CDN is needed.

Keep the workspace small. Core uses std and heap-backed key material. The upstream no_std path is interesting for constrained targets, but needs separate allocation, entropy and stack validation. The default profile contains one KEM, with no silent negotiation. Native SIMD stays under upstream dispatch. There is no custom acceleration or JavaScript primitive.

The legacy QS01 demo remains isolated by key type and API. Do not share its key with KEM consumers. See [ADR 1](docs/decisions/0001-kem.md). No wire format migration or key persistence is promised. The playground is a client and never a dependency. The SDK package contains the distribution files, package metadata and license. Exclude test vectors from runtime artifacts.
