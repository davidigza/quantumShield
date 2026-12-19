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
| CI-01 | P1 | BLOCKED | coordinator | - | Hosted runner evidence requires authorization to push or an owner-triggered run with accessible results. |
| LEGAL-01 | P1 | BLOCKED | coordinator | - | Owner must select a license and confirm a private vulnerability reporting channel before publication. |
| AUDIT-01 | P1 | BLOCKED | coordinator | - | Independent external assessment requires an authorized reviewer and scope. No agent can self-certify. |
| DEVICE-01 | P2 | BLOCKED | qs_web | - | Official mobile support requires real device access and recorded target results. WebKit automation alone is insufficient. |

When a new finding creates work, add one concrete row, its prerequisites and a falsifiable completion check. Never treat blocked rows as passing. Keep completed IDs stable so dependent rows remain meaningful.
