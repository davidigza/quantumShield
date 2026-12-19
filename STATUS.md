# Engineering status · 2026-12-19

## Experimental gate · local evidence only

REL-06 reviewed the local worktree on macOS ARM64. Release remains blocked. Tests use synthetic data.

| Criterion | Current evidence | Outstanding |
| --- | --- | --- |
| Rust and WASM | Formatting, native and WASM Clippy with warnings denied, isolated core and workspace builds, default and all-feature native tests, rustdoc with warnings denied passed. Five core unit tests, seven with the demo, two provider boundary tests and one ACVP suite. | Hosted runner results for all target platforms |
| Integration | 80 pinned samples, direct native and WASM exchanges with OpenSSL, browser and Node workers, malformed input, reported entropy failures and lifecycle checks passed. | Independent review of the public interface and implementation, real devices before any mobile claims |
| Package and measurements | Clean package install, strict TypeScript, Vite under a subpath in Chromium, archived candidate compared with two local rebuilds. Native, Node and offline browser baselines available. | Build provenance and signed artifacts |
| Dependencies | 33 Python tests passed. Offline cargo-deny passed with two duplicate warnings. Local OSV snapshot matched no locked versions. Component lists and notice inputs generated. | Fresh advisory review at release, license and notices, validation tool provenance, private reporting channel |
| Automation | Six project profiles, task selection and blocker reporting verified. Workflow YAML parsed locally and shell steps checked with bash -n. | CI-01 requires hosted results. Local parsing cannot validate runner behavior. |

The KEM has no product encryption protocol. Any change to that scope needs a separate reviewed decision. Production remains outside the experimental gate and requires external assessment and remediation.

## Autonomous work · 2026-12-19

On main at 6bf7ba5 the coordinator preserved the existing experimental.2 changes. This session activated a persistent objective without a numeric token cap. Runtime state belongs to the thread. No account balance is available to the agent. No commit, push, scheduled billing or permission change.

* OPS-01. Codex CLI 0.177.4 rendered all six project agent names before the instructions referenced them. The work queue validates profiles, dependencies, priority order and completion gates. Four queue tests passed. The coordinator delegated separate review, QA, SDK consumer and native work and verified the results.
* SEC-01 and CORE-01. Internal review traced the entropy and cleanup path and identified a native coverage gap. New private helpers simulate partial failures for 64-byte generation and 32-byte encapsulation requests. The public entry points still use getrandom. Seven unit tests with the demo plus the ACVP suite passed. Rebuilt SDK WASM SHA-256 remained unchanged.
* QA-01 and WEB-01. Node, Chromium, Firefox and WebKit passed the exception and same-instance recovery test in the SDK suite, including browser workers. The installed tarball ran in Chromium via Vite under /consumer/ with the expected MIME type and byte-identical WASM. The Chrome demo and the 2,048-cycle memory test passed again. Hosted CI remains unverified.

* SEC-02. Internal review checked private fill functions. A 64-byte seed goes by value into the provider. Its retained d and z and private PKE key have provider cleanup. The 32-byte encapsulation input is borrowed. Partial input buffers use Zeroizing. The Web Crypto view points into WASM and returned JS secrets use separate arrays. Temporary compiler copies, transferred buffers, extra copies, stalled callbacks and forced termination remain outside cleanup guarantees.
* QA-02. Both page-to-worker and worker-to-page transfers were verified with two concurrent workers in Chromium, Firefox and WebKit. Only public keys and encapsulations were transferred by buffer ownership. Test-only digests compared agreement without moving private handles or raw secrets.
* STD-01. [Integration review](research/kem-guidance.md) maps NIST guidance and potential updates to the existing API. Explicitly document key use and identity, confirmation and protocol choices before a product envelope.
* REL-01 and REL-02. The local inventory identified 24 normal wasm32 graph components, 8 build additions, 14 additional demo components and 10 others. It checked the Cargo registry archive hashes. Two clean builds in different work directories produced the same seven package members and identical tarballs matching the recorded experimental.2 hash. The two builds share the host toolchain and dependency caches.
* PERF-01. The initial server-based benchmark was rejected at the automatic approval usage limit. The replacement uses offline contexts and data URLs without a listener. macOS blocked the Chromium Mach port in the sandbox. Automatic review approved the offline run outside it. Firefox rejected intercepted navigation, so the final run avoided navigation entirely. [Offline browser measurements](benchmarks/README.md#offline-browser-series) passed all 120 page agreement checks. Verified target/browser-offline.json against the SDK WASM hash, checked quantile ordering and positive steady-state batches. Coarse clocks limit subphase measurements.

The worktree was subsequently observed at 0835684 tracking origin/main. The local .codex/config.toml changes and .codex/instruccions/promtps belong to the owner and are left unchanged.

* REL-03. Compared the existing experimental.2 tgz with two fresh builds plus the local dist files. All seven files matched. Five regression cases passed, including altered metadata, stale source and duplicate members. See [reproduction commands](docs/reproducibility.md).
* REL-04. Extracted 63 apparent license, copyright and notice files for 30 registry packages into target/wasm-attributions.json. Three local inventory tests passed. A notice review and owner-selected license are still needed.
* QA-03. Node 24.22.0 loaded the actual installed package in two worker_threads, exchanged public inputs via a MessageChannel, compared agreement digests, checked observable disposal and exited normally. npm run test:package also passed strict type checking and Vite asset comparison.
* CI-02. Parsed checks.yml with Ruby YAML, extracted the web comparison step, checked it with bash -n and ran the exact block with the cached wasm-bindgen on PATH. The candidate in target/candidate matched both fresh builds and all seven files. Five comparison tests passed. The isolated native test passed with the installed stable 1.100.1 toolchain. The explicit +1.100.1 alias attempted a rustup sync and could not write outside the workspace. No additional toolchain installed. Hosted results remain outstanding.

* QA-04. Two native provider_boundary integration tests passed. They check both directions with the same RustCrypto provider, raw byte conversions and key and ciphertext error mapping. Only the test peer supplies synthetic inputs.
* QA-05. python3 -B test-vectors/extract.py --check --offline reproduced all 80 rows from four cached, hash-verified ACVP files. SHA-256 217a52ae9efd0452fd3a5977d48bfbdf039202e39557e73741fb19f4c4f3e017. Three regression tests passed. CI checks the fixture without rewriting it.
* QA-06. npm run test:kem and npm run test:browsers passed direct native Rust ↔ Node OpenSSL 3.5.8 exchange, the WASM suite and all three Playwright engines with two workers each. Separate processes exchanged only synthetic test data over local pipes.

* SEC-03. python3 -B security/verify_npm.py checked 19 installed npm packages against SHA-512 verified cached archives, 950 package files and six executable links. The 47 absent optional packages remain unverified. Six local regression cases passed. The web workflow checks before invoking Playwright. Hosted Linux cache layout remains unverified.

* OPS-02. Six tests in scripts/test_work_queue.py passed. The coordinator now sees unresolved prerequisites and explicit blockers separately from eligible work. Broken delimiters, a missing table separator and repeated prerequisites fail validation.

* SEC-04. python3 -B security/inventory.py --cargo-only verified 53 locked registry archives and 1,714 extracted files. Four inventory tests passed, including missing, changed and extra files. The web CI job now checks these inputs before the first workspace build. The local report SHA-256 is a1d1abfc5d2099c28de3e7ad3c7dc367696f52c09867710f389c618ac3e82e2f.

* QA-07. npm run test:lifecycle passed 2,048 sequential exchanges and 128 batches of 12 interleaved operations. Both borrowed views were cleared and key disposal checked on success, throw and synthetic AbortError rejection. WASM linear bytes stayed at 1,179,648 and 1,245,184 after the respective warmups. No JS heap or interruption guarantees.
* REL-05. The npm sbom command rejected the versionless workspace root. The local generator instead uses the existing locked inventory without changing project identity. Three component tests passed. The [offline schema check](security/README.md#component-lists) passed for 32 WASM build components and 66 npm development components. The optional validator was installed only in ignored target/schema-validator. The two inventories are unsigned and exclude the validator and toolchain.

* QA-08. npm run test:package passed the strict installed-package TypeScript consumer and eight compile-only negative checks. Node rejected the three undeclared import paths, exposed only the expected key handle methods and passed manual agreement with explicit clearing. The public WASM asset remains intentionally resolvable. Module exports are an API boundary, not a security sandbox.

* PERF-02. [Five native and five Node processes](benchmarks/README.md#five-process-series--2026-12-19) passed agreement before timing. The driver checked unchanged artifact hashes and recorded ranges in target/local-performance.json. Three parser and summary tests, rustfmt, focused Clippy and Node syntax checks passed. Native keygen p50 ranged from 6.875 to 21.250 µs. No speedup claim. PERF-01 remains separate.

* CI-03. The workflow now installs Clippy for the web job and denies warnings in native and WASM Clippy and native rustdoc, with both default and all features. Extracted the six commands from checks.yml with Ruby YAML and ran them offline with installed Rust 1.100.1, omitting only the redundant rustup version selector. All six passed locally. No hosted execution of the changed workflow is available.

* OPS-03. Removed 14 obsolete files and 15 associated build outputs after comparing the source files with the preserved branch. Locked Cargo metadata lists only core, web and the ACVP harness. All-feature workspace tests passed. Two clean rebuilds matched the existing seven-file experimental.2 archive byte for byte.

See [the queue](BACKLOG.md) for active work and external gates.

## Current working tree · SDK 0.1.0-experimental.2

The experimental.2 work started at 6bf7ba5. The current checkout is 0835684 with additional local checks. The historical baseline below records the previous snapshot.

* [Scoped SDK](docs/decisions/0002-scoped-sdk.md) methods now clean up on success, exceptions and rejected promises. Manual methods remain available. Strict TypeScript consumer and offline package installation passed. Rejected malformed, detached and misleadingly sized public inputs. Initialization recovered after invalid WASM bytes.
* Native and WASM builds, formatting, Clippy and rustdoc passed. Five native unit tests by default, seven with QS01, plus two provider boundary tests and the 80-case ACVP suite. Added checks for all 2,272 truncated key and ciphertext lengths and provider cleanup trait bounds.
* Rebuilt SDK, demo and separate vector harness. Node and the three Playwright engines passed the ACVP run and bidirectional Rust and OpenSSL exchanges. Each browser also ran two module workers concurrently. Each lifecycle check interleaves 16 key scopes. Chrome demo regression passed.
* Node test:lifecycle observed 1,179,648 bytes of WASM linear memory both after 128 warmup exchanges and after another 2,048 sequential exchanges. This check says nothing about JS heap growth, allocator internals or complete erasure.
* [Dependency checks](security/README.md) passed for the locked product graph. Two duplicate-version warnings and a toolchain provenance concern are recorded there. The hosted workflow was edited but has not been run by this session.
* Local dist/quantumshield-sdk-0.1.0-experimental.2.tgz is 29,074 bytes. SHA-256 e8ea7c455d516cc8dc8eddb50063e5a9445006a6f4bfaea9b69ec9654b82d923. The SDK WASM digest is unchanged from the earlier snapshot.

## Historical baseline · SDK 0.1.0-experimental.1

Started from main at 1ab0edb, clean and one existing commit ahead of origin/main. The 32 tracked paths included a two-member Cargo workspace, prototype QS01, a private npm SDK, and Vite client. Only the combined workspace built for wasm32 initially. The isolated core inherited wasm_js from the web crate through feature unification. Both pre-existing native tests and Chrome demo passed. No CI, external vectors, Node initializer or release policy was present.

Phase 0 baseline and the first Phase 1 KEM slice are implemented locally. No new commit, push, publication, license selection or global tool installation.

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

1. Obtain second review of the entropy wrapper, generated glue, memory lifecycle and typed API. Review distribution notices, tool provenance, optional npm packages, SBOM completeness and independent audit requirements. The local automated screens cover a limited scope.
2. Run hosted CI and validate clean installations across target runners. Test Safari, mobile, Edge, other OS/CPU pairs and downstream bundlers before any compatibility promises. Automated WebKit does not establish Safari support.
3. Expand resource checks across devices and assess timing, formal verification feasibility, browser performance and artifact provenance. No exhaustive assurance claims.
4. Evaluate independent provider options, then choose a reviewed protocol before product encryption or hybrid features. No file encryption, signatures, key storage, anti-replay, identity or forward secrecy in the KEM. Keep deployment blocked pending applicable gates.
