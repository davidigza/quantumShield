# Engineering status · 2026-12-19

## Scope and baseline

Started from main at 1ab0edb, clean and one existing commit ahead of origin/main. The 32 tracked paths included a two-member Cargo workspace, prototype QS01, a private npm SDK, Vite client and course material. Only the combined workspace built for wasm32 initially. The isolated core inherited wasm_js from the web crate through feature unification. Both pre-existing native tests and Chrome demo passed. No CI, external vectors, Node initializer or release policy was present.

Phase 0 baseline and the first Phase 1 KEM slice are implemented locally. No new commit, push, publication, license selection or global tool installation. The existing course branch is untouched. COURSE.md, PROGRESS.md, lessons/ and labs/classical/xor/ match feature/lecciones. Proposed cleanup is removal from main only after owner approval and a second comparison. All remain excluded from product builds. No research or historical content was deleted.

## Changes and decisions

* Replaced product instructions in AGENTS.md. Added architecture, threat model, security policy, roadmap, ADR, provider research, contribution and change records.
* Retained the existing provider. Moved target-specific entropy support to the core and replaced the panicking convenience call with private fallible sampling. js-sys was already locked and is now used directly without default features to copy shared secrets into JS without an intermediate Rust Vec. The bindings still expose secret bytes to JS.
* Added kem.rs and typed raw APIs. Kept QS01 in explicit qs01-demo modules, separate app assets and regression tests. SDK now exposes initializeKem. No change to QS01 packet encoding. The older local dist/quantumshield-sdk-0.1.0.tgz is a different prototype. Use dist/quantumshield-sdk-0.1.0-experimental.1.tgz for this snapshot.
* Added public fixtures and hash-checked extractor, isolated tests/acvp WASM harness, tests for the SDK and package, native peer and baseline benchmarks. Added a CI definition with pinned action revisions. No hosted runner has executed it.

## Local verification

Apple M4, 16 GiB, macOS 27.2.1 arm64, rustc and Cargo 1.100.1, wasm-pack 0.15.1, wasm-bindgen 0.2.130, Node 24.22.0 with OpenSSL 3.5.8, npm 11.19.1, Python 3.15.2, Playwright 1.66.1. Installed Rust targets were aarch64-apple-darwin and wasm32-unknown-unknown. Browser downloads occupy about 1.2 GiB in ignored target/browsers.

| Check | Evidence |
| --- | --- |
| cargo fmt, native and WASM Clippy with warnings denied, cargo doc with warnings denied | Passed |
| Locked native build and isolated plus workspace wasm32 builds | Passed after entropy fix |
| cargo test --workspace --locked, then --all-features | 2 unit tests plus one ACVP suite by default. 4 unit tests plus one ACVP suite with QS01. No failures. |
| [ACVP samples](test-vectors/README.md) | All 80 selected cases passed on native and in a separate WASM harness in Node, Chromium, Firefox and WebKit. Provider-level fixtures include expanded keys for testing only. |
| npm run build, npm run build:vectors | Strict TypeScript, release SDK, separate demo and separate test WASM built successfully |
| npm run test:kem | Node WASM to native Rust and Node OpenSSL in both directions. Missing Web Crypto rejected for keygen and encapsulation, followed by recovery. |
| npm run test:browsers | Chromium 161.0.8219.4, Firefox 162.0.1, WebKit 27.2. All passed bidirectional native and OpenSSL exchange. Main realm and worker ran SDK agreement, malformed input, key checks, implicit rejection and disposal. |
| npm test | Installed Chrome passed QS01 two-session exchange, wrong-key, mutation and reload checks |
| npm run test:package | Seven files, local offline installation and SDK call passed. No demo or vector entry points exported. |
| [Benchmarks](benchmarks/README.md) | Single local baseline, no comparative claims |

An early test driver exhausted the Node heap during local pipe handling. Replacing the manual readable-event loop with a bounded async iterator resolved the observed failure. Firefox initially could not locate its profile. The macOS test uses workspace-local process-specific home directories. All three engines passed together after these changes.

Artifact SHA-256 for the local experimental tarball is 68419cca15b737b9c839a55c531ed129c2bb0c22b7f6a1dd37bce5a310e60a96. SDK WASM SHA-256 is d5ac5671a6e5a583bf7f4d65989d1e14decceabfcdf10c02048f6df57f7a5852. These are local observations without signatures or provenance attestations.

## Release blockers and next steps

1. Obtain second review of the entropy wrapper, generated glue, memory lifecycle and typed API. Run dependency and license checks. cargo-audit, cargo-deny, cargo-nextest and cargo-fuzz were absent. Manual RustSec matching is partial. No complete npm advisory assessment or independent audit.
2. Run hosted CI and validate clean installations across target runners. Test Safari, mobile, Edge, other OS/CPU pairs and downstream bundlers before any compatibility promises. Automated WebKit does not establish Safari support.
3. Add fuzzing, resource and concurrency stress, review of timing and formal verification feasibility, browser benchmarks and repeatable artifact provenance. No exhaustive assurance claims.
4. Evaluate independent provider options, then choose a reviewed protocol before product encryption or hybrid features. No file encryption, signatures, key storage, anti-replay, identity or forward secrecy in the KEM. Keep deployment blocked pending applicable gates.
