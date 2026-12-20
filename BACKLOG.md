# QuantumShield work queue

The coordinator maintains this table. Run `python3 scripts/work_queue.py` from the repository root. P0 covers regressions and security, P1 release prerequisites, P2 integration and reproducibility, P3 measurements and maintainability. The queue is a planning aid. Only the active goal authorizes work. See STATUS.md for evidence and ROADMAP.md for later phases.

| ID | Priority | State | Role | Requires | Acceptance or unblock condition |
| --- | --- | --- | --- | --- | --- |
| OPS-01 | P1 | DONE | coordinator | - | Verify six Codex profiles, bounded delegation, persistent goal, queue validation and handoff. |
| SEC-01 | P1 | DONE | qs_security | - | Review entropy and cleanup from Rust to generated glue to SDK, record assumptions and concrete follow-ups. |
| CORE-01 | P1 | DONE | qs_core | SEC-01 | Verify native entropy errors for key generation and encapsulation with no public randomness injection API. |
| QA-01 | P1 | DONE | qs_qa | - | Test Web Crypto exceptions and same-instance recovery in Node, browsers and workers. |
| WEB-01 | P2 | DONE | qs_web | - | Verify a clean tarball installation and Vite production app under a subpath in Chromium. |
| SEC-02 | P1 | DONE | qs_security | CORE-01,QA-01 | Review updated entropy paths and record the precise seed and JS copy boundaries. |
| REL-01 | P1 | DONE | coordinator | - | Produce a repeatable, machine-readable inventory of locked default WASM runtime components, separate optional and development dependencies, and validate hashes. |
| QA-02 | P2 | DONE | qs_qa | - | Test isolated browser worker exchange using transferred public inputs, explicit cleanup and termination without transferring private handles. |
| PERF-01 | P3 | DONE | qs_perf | WEB-01 | Measure all three engines using offline Playwright contexts and data URLs without a listening socket. Record methodology, agreement, startup and steady-state distributions. |
| STD-01 | P2 | DONE | qs_standards | - | Check applicable KEM guidance and official errata against the API, identifying specific protocol decisions before any product envelope. |
| REL-02 | P2 | DONE | coordinator | REL-01 | Compare two clean local SDK builds and report reproducibility of WASM, declarations and package contents with tool versions. |
| REL-03 | P1 | DONE | coordinator | REL-02 | Verify an actual local tarball against both independent local SDK rebuild manifests, reject stale inputs, changed payloads and wrong metadata. |
| QA-03 | P2 | DONE | qs_qa | QA-02 | Prove two Node worker_threads can consume the installed SDK from an offline package and exchange via public material with explicit shutdown. |
| REL-04 | P2 | DONE | coordinator | REL-01 | Generate a deterministic third-party attribution inventory for the WASM build from verified Cargo archives, flagging missing license files and preserving license options. |
| CI-02 | P1 | DONE | coordinator | REL-03 | Enforce fresh SDK candidate comparisons on the hosted workflow, validate steps and syntax locally and keep hosted results separate. |
| QA-05 | P1 | DONE | coordinator | - | Compare the tracked 80-case fixture byte for byte with the four hash-pinned ACVP inputs without rewriting it, test drift rejection and enforce in CI. |
| QA-06 | P1 | DONE | qs_qa | - | Verify direct bidirectional agreement of native Rust with Node OpenSSL using only ephemeral local test data, in addition to the WASM peer tests. |
| QA-04 | P2 | DONE | qs_qa | CORE-01 | Cover public key and ciphertext conversion against provider boundaries with reproducible synthetic inputs and public API agreement on native Rust. |
| SEC-03 | P1 | DONE | coordinator | REL-01 | Check installed npm package files against SHA-512 verified cached archives, fail on drift or missing mandatory packages and distinguish optional entries. |
| OPS-02 | P2 | DONE | coordinator | OPS-01 | Surface blocked work and prerequisites on handoff and reject malformed queue rows that would silently disappear. Verify ordering and failure behavior with tests. |
| SEC-04 | P1 | DONE | coordinator | REL-01,SEC-03 | Compare extracted Cargo registry files with checksum-verified archives and detect additional, changed or missing files before building. |
| QA-07 | P2 | DONE | qs_web | QA-01 | Exercise repeated concurrent success, failure and cancellation by callback rejection in the Node WASM lifecycle check, verify cleanup and memory plateau. |
| REL-05 | P2 | DONE | coordinator | SEC-04 | Produce a local CycloneDX component list for the default WASM build, check coverage against Cargo metadata and verify the npm development SBOM against the lock. |
| REL-06 | P1 | DONE | coordinator | REL-05,QA-07,QA-06,CI-02 | Reconcile local checks with the experimental gate, verify the integrated worktree and document remaining release conditions. |
| QA-08 | P2 | DONE | coordinator | QA-03 | Check the installed TypeScript type boundary and enforce the intended ESM entry points and opaque key handle using positive and negative consumer tests. |
| PERF-02 | P3 | DONE | coordinator | REL-06 | Verify agreement before sampling, summarize five fresh native and Node runs with variability, tool versions and artifact hashes. |
| CI-03 | P1 | DONE | coordinator | CI-02 | Enforce the local WASM lint and rustdoc warning checks in the workflow, including default and demo feature sets. Verify commands locally. |
| OPS-03 | P2 | DONE | coordinator | - | Remove obsolete training files and their build outputs from the product worktree. Verify workspace membership and package reproducibility. |
| OPS-04 | P1 | DONE | coordinator | OPS-02 | Align the roadmap objective with all outstanding queue IDs and verify coverage. |
| CI-01 | P1 | DONE | coordinator | - | Verify the existing Portable checks run for 7b5b689, including every native matrix job, dependency review and web job. |
| REL-07 | P1 | DONE | coordinator | REL-03,CI-01 | Compare the local candidate's selected build inputs against the exact Git tree tested by hosted CI. Reject added, missing or different source bytes and document the scope for review. |
| LEGAL-01 | P1 | DONE | coordinator | - | Apply owner-selected Apache-2.0 to first-party code, verify packaged terms and document the confirmed private reporting channel. |
| AUDIT-02 | P1 | DONE | coordinator | LEGAL-01 | Prepare an internal assessment dossier, unsent request, scope, limitations, remediation and reproducible evidence for an authorized independent reviewer. |
| WEB-02 | P1 | DONE | qs_web | QA-08 | Build an iPhone-friendly standalone SDK diagnostic with explicit run and private JSON export, bounded exchanges and module worker check. |
| QA-09 | P1 | DONE | qs_qa | QA-08 | Test the diagnostic at phone viewport size across browser engines, validate reports and failures without publishing. |
| REL-08 | P1 | DONE | coordinator | REL-07 | Produce a locally tested private prerelease build with a repeatable candidate verification command and explicit outstanding gates. |
| CI-04 | P1 | DONE | coordinator | REL-08 | RC3 at 0fb7c71 passed all six hosted jobs in run 50641848317. Verified pinned archive, selected revision inputs and isolated review inventory. Repeat on candidate change. |
| AUDIT-01 | P1 | BLOCKED | coordinator | - | Independent external assessment requires an authorized reviewer and scope. No agent can self-certify. |
| DEVICE-01 | P2 | BLOCKED | qs_web | - | Repeat the physical Safari diagnostic on RC3. Record the model, date, iOS and Safari versions with a matching report. RC1 passed on iPhone 15 Pro with Safari version unknown. |
| PLAN-01 | P1 | DONE | coordinator | REL-08 | Record the manual QS01 result separately from RC1 and validate the remaining release and messaging queue. |
| REL-09 | P1 | DONE | qs_security | REL-08 | Map shipped components to required notices, check advisory coverage and document unresolved provider, license and provenance gaps against the RC1 archive. |
| AUDIT-03 | P1 | READY | coordinator | AUDIT-01 | Map each finding to a fix or documented resolution, rerun affected tests and obtain independent retest evidence for the revised build. |
| REL-10 | P1 | READY | coordinator | CI-04,CI-05,REL-09,REL-12,AUDIT-03,QA-13 | Match CI inputs, reviewed revision, SBOM and rebuilt digests. Record a release decision with any unresolved gates blocking promotion. |
| WEB-03 | P2 | DONE | qs_web | WEB-02,QA-09 | Document Android Chrome device steps and test report validation for both successful and failed downloads without collecting device identifiers. |
| DEVICE-02 | P2 | BLOCKED | qs_qa | WEB-03 | Obtain a physical Android RC3 run with model, OS, Chrome version, date and matching successful candidate report. |
| STD-02 | P2 | DONE | qs_standards | STD-01 | Compare maintained messaging protocols against recipient authentication, key lifecycle, interoperability and browser requirements. Record primary sources and a recommendation or gaps. |
| API-01 | P2 | DONE | qs_core | STD-02 | Draft a Rust and TypeScript messaging contract with bounds, errors, key ownership, migration and peer test cases. Keep QS01 experimental. |
| API-02 | P2 | BLOCKED | qs_core | API-01 | After owner approval of protocol and public contract, implement via established providers and pass native, WASM, independent peer and negative tests. |
| AUDIT-04 | P1 | BLOCKED | coordinator | API-02 | Obtain authorized independent review of the messaging scope and document remediation and retest against the final revision. |
| REL-11 | P2 | READY | coordinator | REL-10,DEVICE-01,DEVICE-02,AUDIT-04 | Prepare a private 1.0.0 readiness report covering final build checks, review coverage, platform retests, migration and remaining blockers. Reserve release authorization for the owner. |
| CI-05 | P1 | DONE | coordinator | REL-09 | Check hosted selected inputs against the checked-out revision and compare the RC1 archive against the reviewed digest. Test mismatch rejection locally. |
| REL-12 | P1 | DONE | coordinator | REL-09 | Generate a deterministic private attribution review bundle bound to the verified candidate and test notice coverage without modifying RC1. |
| QA-10 | P1 | DONE | qs_qa | WEB-03 | Bound report reads and reject ambiguous duplicate JSON keys at all levels. Recheck the recorded iPhone report. |
| REL-13 | P1 | DONE | coordinator | REL-12 | Reject SDK install hooks and both bundled dependency spellings before packing. Test the metadata gate against synthetic manifests. |
| WEB-04 | P2 | DONE | qs_web | REL-13 | Exercise the installed Vite consumer under a non-root path on Chromium, Firefox and WebKit. Match the served WASM bytes and MIME type and complete agreement on each. |
| QA-11 | P1 | DONE | qs_qa | WEB-04 | Compare the package under consumer test with the reviewed tarball and every installed member against SDK output. Reject divergent bytes before execution. |
| WEB-05 | P1 | DONE | qs_web | QA-10 | Reproduce the mobile ZIP with stable metadata. Detect stale files and unsafe links in the staging tree before writing, preserve user files and test repeated builds. |
| QA-12 | P2 | DONE | qs_qa | WEB-05 | Exercise mobile diagnostic delivery under a versioned subpath and a missing module worker. Verify exported failure reports in three browser engines. |
| SEC-05 | P1 | DONE | qs_security | REL-09 | Check installed npm package identity and executable declarations against verified package manifests. Reject ambiguous paths and cross-package executable targets. |
| REL-14 | P1 | DONE | coordinator | REL-13 | Identify the wasm-bindgen helper actually used in local reproduction, compare its version with Cargo.lock and capture its digest. Test missing and mismatched helper evidence without changing the RC1 archive. |
| REL-15 | P1 | DONE | coordinator | REL-14 | Compare observed macOS ARM64 and expected Linux x64 wasm-bindgen helpers against upstream release archives and published digests. Document trust limits and verify mismatch rejection. |
| REL-16 | P0 | DONE | coordinator | REL-15 | Remove host paths from WASM outputs and preserve RC1. Verify private RC2 across different Cargo registry roots, reject local paths and keep the exact hosted digest check. |
| QA-13 | P1 | DONE | qs_qa | REL-16 | Revalidate RC2 against native, WASM, independent peer, browsers, private mobile bundle and dependency gates. Keep prior physical results separate. |
| REL-17 | P1 | DONE | coordinator | REL-16 | Automate the alternate Cargo home regression in offline reproduction using a fresh registry source tree. Match the entire archive and preserve existing evidence on failure. |
| QA-14 | P2 | DONE | qs_qa | QA-13 | Extend Node lifecycle coverage to browser WASM linear memory after warmup and callback failures in Chromium, Firefox and WebKit. Verify release of scoped views without exporting secrets or claiming physical erasure. |
| STD-03 | P2 | DONE | qs_standards | STD-01 | Evaluate version-specific libcrux ML-KEM provider evidence against ADR 1, including portable builds, entropy, zeroization, verification scope, licensing and adoption gaps. |
| QA-15 | P2 | DONE | qs_qa | QA-14 | Exercise the installed SDK from an actual browser module worker bundled under a subpath and check agreement, disposal and exact WASM delivery in all three engines. |
| QA-16 | P2 | DONE | qs_qa | QA-15 | Check bidirectional raw public key interoperability with Node Web Crypto ML-KEM-768 for native Rust, Node WASM and browsers. Keep the existing OpenSSL tests and document shared provider limits. |
| QA-17 | P2 | DONE | qs_qa | QA-14 | Verify ADR 2 ownership on callback field replacement, manual early disposal and PromiseLike rejection in Node, browser and worker tests. |
| PERF-03 | P3 | DONE | qs_perf | QA-17,REL-17 | Replace stale performance evidence for the 81,014-byte module with a separate RC2 series, matching SDK and WASM digests before and after serial native, Node and three-engine measurements. Retain the old baseline as historical. |
| AUDIT-05 | P1 | DONE | coordinator | REL-17,QA-17 | Generate a private, explicit file digest inventory for RC2 review. Validate candidate, build inputs, scopes, stale files, unsafe links and optional Git revision without bundling or disclosing files. |
| WEB-06 | P1 | DONE | qs_web | QA-12 | Reject changed SDK archive identity when a diagnostic page reuses a loaded module. Test same-page retries, metadata failure and restored build in three engines. |
| REL-18 | P1 | DONE | coordinator | AUDIT-05,REL-05 | Bind both SBOM digests to the candidate review inventory. Reject stale or missing component lists against freshly verified inputs and preserve the prior inventory on failure. |
| CI-06 | P1 | DONE | coordinator | REL-17 | Compare complete experimental archives built without debug names from two clean compiler outputs and an alternate registry. Keep the approved RC2 and its digest check unchanged. |
| REL-19 | P1 | DONE | coordinator | CI-06 | Reject repackaged RC2 bytes even in an empty local dist. Reject conflicting destinations before replacing build evidence. Test matching and rejected paths. |
| REL-20 | P1 | DONE | coordinator | REL-19,CI-06 | Prepare private 0.1.0-rc.3 locally. Preserve RC2, match the name-free CLI output, reproduce the new archive, test installed consumers and refresh diagnostic and review evidence. |
| OPS-05 | P2 | DONE | coordinator | OPS-02 | Triage the owner’s architecture notes, avoid duplicate work and validate the new dependencies without changing RC3 release gates. |
| VAULT-01 | P2 | DONE | qs_security | API-01 | Draft a local key protection threat model. Trace random data keys, wrapping keys and plaintext access across app, OS and provider. Use local verification only to authorize operations. Exclude biometric samples, templates and biometric key derivation. Cover device loss, enrollment changes and compromised hosts. |
| CBOM-01 | P2 | DONE | coordinator | REL-18 | Generate a local cryptographic inventory alongside the SBOM. Bind algorithm, purpose, parameter set, key sizes and provider version to each artifact digest. Separate shipped SDK, QS01 and test-only code. Test stale hashes and scope leaks. Collect no runtime events, keys or device identifiers. |
| STD-04 | P2 | DONE | qs_standards | STD-02 | Assess established hybrid X25519 and ML-KEM-768 profiles for the messaging proposal. Compare exact specifications, authenticated peer and transcript binding, domain separation, key updates, native and WASM providers and independent peers. Record gaps or a recommendation for API-02. Do not design a custom combiner. |
| VAULT-02 | P2 | DONE | qs_standards | VAULT-01 | Compare Apple Keychain and Secure Enclave, Android Keystore and StrongBox, and WebAuthn using primary sources. Distinguish user verification, biometric-only enforcement, hardware backing, wrapping and key export. Document unsupported guarantees, fallback behavior and physical test requirements per platform. |
| VAULT-03 | P2 | DONE | qs_core | VAULT-02 | Draft an internal Rust and TypeScript vault contract separate from the KEM. Specify opaque handles, bounded inputs, per-operation authorization, expiry, cancellation, revocation and disposal. Map typed errors across runtimes. Define explicit recovery or re-enrollment after device loss without silent fallback or automatic escrow. |
| VAULT-04 | P2 | BLOCKED | qs_qa | VAULT-03 | After owner approval of platform, recovery policy and API scope, validate a separate pilot adapter with synthetic keys. Test cancellation, timeout, enrollment change, unsupported hardware, revocation and recovery. Confirm failed authorization releases no plaintext. Record physical device evidence separately from SDK compatibility. |
| QA-18 | P2 | READY | qs_qa | API-02 | Exercise the approved messaging profile with independent fixtures. Check authenticated version and suite fields, cross-context rejection, key rotation at message and byte limits, interrupted updates and rollback. Verify that updates prevent nonce reuse and reject downgrades without partial state commits. Exclude QS01 migration. |
| STD-05 | P3 | DONE | qs_standards | CBOM-01 | Assess ML-DSA for artifact signing separately from messaging. Document signature context, signer identity, trust distribution, revocation, provider support and independent verification options. Record a go or defer decision for owner review without changing the release signing policy. |
| REL-21 | P1 | DONE | coordinator | CI-04,REL-20 | Bind the private attribution report to the audit inventory. Reject missing or stale notices without overwriting evidence and reconcile RC3 inputs with the WASM component list. |
| QA-19 | P2 | DONE | coordinator | QA-17 | Exercise overlapping decapsulation callbacks on one SDK key with exhaustive three-operation settlement order, rejection and early disposal. Verify independent view lifetimes and rejection of new work after disposal across Node, browsers and workers. |
| QA-20 | P2 | DONE | coordinator | QA-19 | Clear manual shared-secret views and release keys in the KEM check and native exchange drivers, including failed comparisons and peer errors. Verify with synthetic failure injection and browser interoperability. |

## Architecture proposals

The [architecture notes](ideas-pqc-biometria-arquitectura.md) inform these investigations. They add no RC3 release gates or public API commitments. The [messaging draft](docs/messaging-api.md) still governs session state and migration. Existing provider reviews, secret cleanup and vector tests remain in scope. Defer custom cascades, bespoke ratchets, remote algorithm switches and exceptional-access mechanisms. Keep key custody decisions outside the portable core.

When a new finding creates work, add one concrete row, its prerequisites and a falsifiable completion check. Never treat blocked rows as passing. Keep completed IDs stable so dependent rows remain meaningful.
