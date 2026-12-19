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
| PERF-01 | P3 | ACTIVE | qs_perf | WEB-01 | Record reproducible browser initialization and operation distributions across all three local engines with environment and sample counts. |
| STD-01 | P2 | ACTIVE | qs_standards | - | Check applicable KEM guidance and official errata against the API, identifying specific protocol decisions before any product envelope. |
| REL-02 | P2 | ACTIVE | coordinator | REL-01 | Compare two clean local SDK builds and report reproducibility of WASM, declarations and package contents with tool versions. |
| CI-01 | P1 | BLOCKED | coordinator | - | Hosted runner evidence requires authorization to push or an owner-triggered run with accessible results. |
| LEGAL-01 | P1 | BLOCKED | coordinator | - | Owner must select a license and confirm a private vulnerability reporting channel before publication. |
| AUDIT-01 | P1 | BLOCKED | coordinator | - | Independent external assessment requires an authorized reviewer and scope. No agent can self-certify. |
| DEVICE-01 | P2 | BLOCKED | qs_web | - | Official mobile support requires real device access and recorded target results. WebKit automation alone is insufficient. |

When a new finding creates work, add one concrete row, its prerequisites and a falsifiable completion check. Never treat blocked rows as passing. Keep completed IDs stable so dependent rows remain meaningful.
