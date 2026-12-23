# Private assessment brief for enterprise records

Internal draft. No disclosure, engagement or deployment approval. The [enterprise experiment](../../enterprise/README.md) has a separate assessment scope from the KEM SDK. Review [ADR 3](../../docs/decisions/0003-enterprise.md) and the [threat model](../../THREAT_MODEL.md) first.

## Questions for independent review

| Boundary | Local evidence | Additional evidence required |
| --- | --- | --- |
| Key custody and context | Rust core, pinned client, simulated per-operation workload renewal and replacement, synthetic provider, Rust and Node peer tests | Bank-approved provider, exact service tier and client, authenticated resource identity in both directions, least privilege, key rotation, credential renewal, bounded decoding, handling of transient data keys and provider logs |
| Revocation and audit | Guard, current-record reads, migration and transaction tests | Demonstrate a stable authenticated principal through release and commit. Check revocation during audit and delivery. Distinguish provider success from content authentication and final delivery. Review redaction and audit outages. |
| Rollback and operation history | Journal, exact committed record checks, SQLite backup divergence, process interruption and application restart tests | Verify independent authority for the winning encrypted bytes even if two candidates share a revision. Check the rotation adapter compares source bytes and authorizes both generations in the commit transaction. Restore from backups and reconcile trusted revisions, tombstones, receipt retention, operation uniqueness and key generations. Assess actual database isolation, durability and key service continuity. The synthetic parent retains its wrapping key. |
| Web transport | Strict TypeScript client, stalled transport and cancellation checks, synthetic child process and desktop browser tests | Inspect the actual authenticated transport, session invalidation, allocation limits before response parsing, timeout enforcement and cleanup of every copy. The browser sees authorized plaintext. |

Use synthetic inputs throughout. Record each finding against a source digest and the affected configuration. Require a reproducible regression, remediation and independent retest before closure. Keep raw logs, credentials, customer data and key material outside reports.

## Rehearsal

Use a trusted idle checkout, cached Cargo and npm dependencies, local Playwright engines and the prerequisites in the enterprise guide. From the repository root run

```sh
python3 -B security/test_records_review.py
python3 -B security/records_review.py
python3 -B security/records_review.py --check
```

The runner copies an explicit file list to a temporary directory, installs the locked npm tree from cache with scripts disabled, verifies installed files and runs the enterprise suite. It compares scoped inputs in both trees before recording success. The private report in `target/records-review.json` contains relative paths, hashes, local tool versions and the successful command list. It excludes logs and source contents. A failed run leaves earlier reports untouched. Check the exit status for the current run.

Schema 2 also records the SQLite runtime reported by isolated Python and the engine versions reported by the successful Playwright sessions. The runner compares all three observations with the browser manifest in the integrity-checked, cached playwright-core archive. A mismatch requires investigation, including any platform-specific Playwright overrides. Verification with `--check` requires the same cached archive. It checks the current SQLite version and expected engine versions without launching browsers. It cannot detect replacement of the browser binaries since the rehearsal.

An uncommitted draft has a null revision. For a reviewed commit supply the same `--revision FULL_COMMIT_ID` to both generation and verification. The checker compares current inputs and version metadata with the existing report without rerunning tests. This unsigned local record cannot authenticate its author, establish toolchain integrity or substitute for independent execution. Browser binaries, caches, system libraries and environmental configuration remain external. Review the allowlist before any authorized handoff. No files are sent by this procedure.
