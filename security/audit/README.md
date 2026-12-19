# QuantumShield independent assessment brief

**Internal draft. No engagement or external distribution has been authorized.** The current SDK is a private release candidate. An independent reviewer has not assessed it.

1. Agree on the [technical scope](TECHNICAL_SCOPE.md), exclusions, target platforms, confidentiality and retention with the owner. Review [known limits](../../THREAT_MODEL.md) and [the candidate evidence](TEST_EVIDENCE.md).
2. Before external handoff, identify an immutable revision containing the changes, repeat CI and compare the candidate against that revision. Review the allowlist of files and who can receive them. Do not send a working directory, raw logs, credentials or user data.
3. Use the [unsent request](AUDIT_REQUEST.md) only after owner approval. Obtain a written scope, price, dates, reviewer independence statement and retest terms before commissioning work.
4. Track each result through [remediation and independent verification](REMEDIATION_PLAN.md). Reassess coverage whenever the implementation, dependency versions, compiler or shipped bytes change.

The candidate exercises the raw key establishment API. The mobile diagnostic is a separate test client. Include its handling of SDK inputs, failures, worker communication and report fields in integration review. The mobile report is self-reported evidence and contains no device attestation.
