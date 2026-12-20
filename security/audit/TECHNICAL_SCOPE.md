# Proposed technical scope for independent review

Internal draft for AUDIT-02, 2026-12-20. Include scripts/build_wasm.py, the generator pins and path remapping, including the removal of the SDK name section and byte comparison with the pinned CLI in the build review. Review the default raw ML-KEM-768 implementation in the native Rust core and the WebAssembly build consumed by `@quantumshield/sdk` 0.1.0-rc.3. Identify the reviewed source snapshot, lockfiles, build flags and package digest in the report. Paths below are repository-relative. Generated files refer to outputs of that build.

Read [architecture](../../ARCHITECTURE.md), [threat model](../../THREAT_MODEL.md) and [security policy](../../SECURITY.md) first. Use synthetic data only. This proposal records no assessment outcome.

## Review the data flow

1. **Entropy and provider calls.** Trace `crates/core/src/lib.rs` and `crates/core/src/kem.rs` against [ADR 1](../../docs/decisions/0001-kem.md). Check the OS and Web Crypto paths through getrandom, including partial fills and failure propagation. Inspect the 64-byte seed passed to RustCrypto ml-kem 0.3.8 and the fresh private 32-byte input to its deterministic encapsulation API. Verify callers cannot select randomness. Check zeroizing buffers, provider copies and key drop behavior.
2. **Untrusted wire bytes.** Follow the 1184-byte public key through provider encoding validation and the 1088-byte ciphertext through decapsulation. Check length errors and preservation of implicit rejection for modified full-length ciphertexts across layers. A returned 32-byte secret establishes neither ciphertext validity nor peer identity. Compare the raw formats with the references and version caveats in [provider evidence](../../research/providers.md) and [KEM guidance](../../research/kem-guidance.md).
3. **WASM and JavaScript ownership.** Trace `crates/web/src/lib.rs`, generated `packages/sdk/dist/wasm/quantumshield_web.js` and `packages/sdk/src/index.ts` against [ADR 2](../../docs/decisions/0002-scoped-sdk.md). Check initialization and retry, intrinsic typed-array checks and bounded snapshots before glue allocation. Follow opaque key handles, temporary encapsulation results and secret copies into JS. Check manual disposal and callback cleanup on success, throw and asynchronous rejection.
4. **Build and delivery.** Inspect `crates/core/Cargo.toml`, `crates/web/Cargo.toml`, `Cargo.lock`, `package.json`, `package-lock.json` and `packages/sdk/package.json`. Check resolved features, zeroize, getrandom, wasm-bindgen and js-sys, including generated imports and the exported `packages/sdk/dist/wasm/quantumshield_web_bg.wasm`. Separate runtime dependencies from build and test tooling. Reconcile package contents, advisory dates and provenance gaps with [dependency checks](../README.md) and [rebuild procedure](../../docs/reproducibility.md).

## Evidence to inspect

| Question | Local checks |
| --- | --- |
| Do errors, validation and provider assumptions match the public API? | Unit tests in `crates/core/src/kem.rs` and `crates/core/tests/provider_boundary.rs` |
| Which pinned cases run on native and WASM? | `test-vectors/README.md`, `test-vectors/ml-kem-768.txt`, `crates/core/tests/acvp.rs`, `tests/acvp/src/lib.rs` |
| Do both directions agree with the Node crypto peer across runtimes? | `crates/core/examples/interop.rs`, `tests/interop.mjs`, `tests/node-worker.mjs`, `tests/worker.mjs` |
| Are invalid inputs and resource lifetimes covered? | `tests/check.mjs`, `tests/lifecycle.mjs` |
| What does a package consumer receive? | `tests/package.mjs`, `tests/type-contract.ts`, `scripts/reproduce_sdk.py` |

## Limits and exclusions

Verify isolation of deterministic fixtures and the optional QS01 demo (`crates/core/src/qs01.rs`, `crates/web/src/qs01.rs`, `apps/web/app.js`) from the SDK. Demo protocol assessment is excluded. The caller owns recipient authentication, protocol context, replay handling, key confirmation, rotation and resource limits. Static recipient keys provide no forward secrecy.

Assume trusted host entropy, origin, module bytes and JS realm. Workers cannot isolate secrets from a compromised host. Copies, detached buffers, stalled callbacks and forced termination limit cleanup. Functional checks cannot establish physical erasure, timing or fault resistance, provider assurance or FIPS validation. Record actual platform and peer versions and distinguish untested environments from those exercised in [status](../../STATUS.md).
