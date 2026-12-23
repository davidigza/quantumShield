# QuantumShield independent assessment brief

**Internal draft. No engagement or external distribution has been authorized.** The current SDK is a private release candidate. An independent reviewer has not assessed it.

1. Agree on the [technical scope](TECHNICAL_SCOPE.md), exclusions, target platforms, confidentiality and retention with the owner. Review [known limits](../../THREAT_MODEL.md) and [the candidate evidence](TEST_EVIDENCE.md).
2. Before external handoff, identify an immutable revision containing the changes, repeat CI and compare the candidate against that revision. Review the allowlist of files and who can receive them. Do not send a working directory, raw logs, credentials or user data.
3. Use the [unsent request](AUDIT_REQUEST.md) only after owner approval. Obtain a written scope, price, dates, reviewer independence statement and retest terms before commissioning work.
4. Track each result through [remediation and independent verification](REMEDIATION_PLAN.md). Reassess coverage whenever the implementation, dependency versions, compiler or shipped bytes change.

The candidate exercises the raw key establishment API. The mobile diagnostic is a separate test client. Include its handling of SDK inputs, failures, worker communication and report fields in integration review. The mobile report is self-reported evidence and contains no device attestation.

## Enterprise experiment

The [enterprise assessment brief](RECORDS.md) covers the separate record library, bank integration boundaries and local rehearsal. Its evidence is independent of the RC3 inventory.

## Private digest inventory

After [building and verifying RC3](../../docs/reproducibility.md), prepare a local draft in a trusted, idle workspace. Preserve any previous evidence before regenerating inputs.

```sh
python3 -B security/sbom.py
python3 -B security/review_bundle.py dist/quantumshield-sdk-0.1.0-rc.3.tgz
python3 -B scripts/audit_inventory.py
```

The schema 3 report in `target/audit-inventory.json` records fixed repository-relative paths and hashes, the archive digest, its eight member hashes, both CycloneDX file digests and the SHA-256 of `target/attribution-review.json`. Both generators run again with `--check` inside the inventory command. They compare existing files byte for byte against fresh output without rewriting them. Missing or stale evidence stops inventory generation. The npm list covers development tools. The private attribution report covers registry inputs to the WASM build. See [RC3 review limits](TEST_EVIDENCE.md#rc3-attribution-coverage).

A local draft reports UNVERIFIED with a null revision. For a reviewed commit use the full ID below.

```sh
python3 -B scripts/audit_inventory.py --revision "${REVIEWED_COMMIT:?Set the reviewed commit ID}"
```

The check requires every listed source file to match the revision, including the review scope, worker tests and build scripts. A failure leaves any previous report in place. Require a successful exit and the intended revision. The CI variant uses its own staging directory. Neither command transfers files or produces a signature.

Review the [explicit file list](../../scripts/audit_inventory.py) for each engagement. This list describes inputs for inspection. It excludes device reports, raw logs, internal status, third-party caches and working directories. It is not a self-contained checkout. Review sensitive content inside allowed files separately. The inventory assumes a trusted, idle workspace. A matching digest grants no permission to share.
