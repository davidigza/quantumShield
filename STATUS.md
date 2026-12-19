# Engineering status · 2026-12-19

## Autonomous work · 2026-12-19

On main at 6bf7ba5 the coordinator preserved the existing experimental.2 changes. This session activated a persistent objective without a numeric token cap. Runtime state belongs to the thread. No account balance is available to the agent. No commit, push, scheduled billing or permission change.

* OPS-01. Codex CLI 0.177.4 rendered all six project agent names before the instructions referenced them. The work queue validates profiles, dependencies, priority order and completion gates. Four queue tests passed. The coordinator delegated separate review, QA, SDK consumer and native work and verified the results.
* SEC-01 and CORE-01. Internal review traced the entropy and cleanup path and identified a native coverage gap. New private helpers simulate partial failures for 64-byte generation and 32-byte encapsulation requests. The public entry points still use getrandom. Seven unit tests with the demo plus the ACVP suite passed. Rebuilt SDK WASM SHA-256 remained unchanged.
* QA-01 and WEB-01. Node, Chromium, Firefox and WebKit passed the exception and same-instance recovery test in the SDK suite, including browser workers. The installed tarball ran in Chromium via Vite under /consumer/ with the expected MIME type and byte-identical WASM. The Chrome demo and the 2,048-cycle memory test passed again. Hosted CI remains unverified.

See [the queue](BACKLOG.md) for active work and external gates.

## Current working tree · SDK 0.1.0-experimental.2

Started from a clean main at 6bf7ba5 tracking origin/main. Changes since that revision are local. No new commit, push or publication. The historical baseline below records the previous snapshot.

* [Scoped SDK](docs/decisions/0002-scoped-sdk.md) methods now clean up on success, exceptions and rejected promises. Manual methods remain available. Strict TypeScript consumer and offline package installation passed. Rejected malformed, detached and misleadingly sized public inputs. Initialization recovered after invalid WASM bytes.
* Native and WASM builds, formatting, Clippy and rustdoc passed. Four native unit tests by default, six with QS01, plus the 80-case ACVP suite. Added checks for all 2,272 truncated key and ciphertext lengths and provider cleanup trait bounds.
* Rebuilt SDK, demo and separate vector harness. Node and the three Playwright engines passed the ACVP run and bidirectional Rust and OpenSSL exchanges. Each browser also ran two module workers concurrently. Each lifecycle check interleaves 16 key scopes. Chrome demo regression passed.
* Node test:lifecycle observed 1,179,648 bytes of WASM linear memory both after 128 warmup exchanges and after another 2,048 sequential exchanges. This check says nothing about JS heap growth, allocator internals or complete erasure.
* [Dependency checks](security/README.md) passed for the locked product graph. Two duplicate-version warnings and a toolchain provenance concern are recorded there. The hosted workflow was edited but has not been run by this session.
* Local dist/quantumshield-sdk-0.1.0-experimental.2.tgz is 29,074 bytes. SHA-256 e8ea7c455d516cc8dc8eddb50063e5a9445006a6f4bfaea9b69ec9654b82d923. The SDK WASM digest is unchanged from the earlier snapshot.

## Historical baseline · SDK 0.1.0-experimental.1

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

1. Obtain second review of the entropy wrapper, generated glue, memory lifecycle and typed API. Review distribution notices, tool provenance, npm integrity, SBOM and independent audit requirements. The local automated screens cover a limited scope.
2. Run hosted CI and validate clean installations across target runners. Test Safari, mobile, Edge, other OS/CPU pairs and downstream bundlers before any compatibility promises. Automated WebKit does not establish Safari support.
3. Expand resource and concurrency stress, add fuzzing, review of timing and formal verification feasibility, browser benchmarks and repeatable artifact provenance. No exhaustive assurance claims.
4. Evaluate independent provider options, then choose a reviewed protocol before product encryption or hybrid features. No file encryption, signatures, key storage, anti-replay, identity or forward secrecy in the KEM. Keep deployment blocked pending applicable gates.
