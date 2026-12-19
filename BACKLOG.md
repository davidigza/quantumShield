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
| CI-01 | P1 | DONE | coordinator | - | Verify the existing Portable checks run for 7b5b689, including every native matrix job, dependency review and web job. |
| REL-07 | P1 | DONE | coordinator | REL-03,CI-01 | Compare the local candidate's selected build inputs against the exact Git tree tested by hosted CI. Reject added, missing or different source bytes and document the scope for review. |
| LEGAL-01 | P1 | DONE | coordinator | - | Apply owner-selected Apache-2.0 to first-party code, verify packaged terms and document the confirmed private reporting channel. |
| AUDIT-02 | P1 | DONE | coordinator | LEGAL-01 | Prepare an internal assessment dossier, unsent request, scope, limitations, remediation and reproducible evidence for an authorized independent reviewer. |
| WEB-02 | P1 | DONE | qs_web | QA-08 | Build an iPhone-friendly standalone SDK diagnostic with explicit run and private JSON export, bounded exchanges and module worker check. |
| QA-09 | P1 | DONE | qs_qa | QA-08 | Test the diagnostic at phone viewport size across browser engines, validate reports and failures without publishing. |
| REL-08 | P1 | DONE | coordinator | REL-07 | Produce a locally tested private prerelease build with a repeatable candidate verification command and explicit outstanding gates. |
| CI-04 | P1 | BLOCKED | coordinator | REL-08 | New candidate inputs differ from 7b5b689. Await owner-provided immutable revision and matching hosted checks before promotion. |
| AUDIT-01 | P1 | BLOCKED | coordinator | - | Independent external assessment requires an authorized reviewer and scope. No agent can self-certify. |
| DEVICE-01 | P2 | BLOCKED | qs_web | - | Confirm the Safari version for the recorded iPhone 15 Pro run on iOS 27.2.1. The RC1 report matched and all nine checks passed. |
| PLAN-01 | P1 | DONE | coordinator | REL-08 | Record the manual QS01 result separately from RC1 and validate the remaining release and messaging queue. |
| REL-09 | P1 | DONE | qs_security | REL-08 | Map shipped components to required notices, check advisory coverage and document unresolved provider, license and provenance gaps against the RC1 archive. |
| AUDIT-03 | P1 | READY | coordinator | AUDIT-01 | Map each finding to a fix or documented resolution, rerun affected tests and obtain independent retest evidence for the revised build. |
| REL-10 | P1 | READY | coordinator | CI-04,CI-05,REL-09,REL-12,AUDIT-03 | Match CI inputs, reviewed revision, SBOM and rebuilt digests. Record a release decision with any unresolved gates blocking promotion. |
| WEB-03 | P2 | DONE | qs_web | WEB-02,QA-09 | Document Android Chrome device steps and test report validation for both successful and failed downloads without collecting device identifiers. |
| DEVICE-02 | P2 | BLOCKED | qs_qa | WEB-03 | Obtain a physical Android run with model, OS, Chrome version, date and matching successful candidate report. |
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
| REL-15 | P1 | ACTIVE | coordinator | REL-14 | Compare observed macOS ARM64 and expected Linux x64 wasm-bindgen helpers against upstream release archives and published digests. Document trust limits and verify mismatch rejection. |

When a new finding creates work, add one concrete row, its prerequisites and a falsifiable completion check. Never treat blocked rows as passing. Keep completed IDs stable so dependent rows remain meaningful.
