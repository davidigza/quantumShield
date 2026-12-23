# Product roadmap

## Primary objective · portable post-quantum SDK with banking reliability

Follow [ADR 5](docs/decisions/0005-product.md) across all phases. Preserve RC3 and the distinct custody models. Require evidence before claiming any banking capability.

[ADR 6](docs/decisions/0006-delivery.md) sets the order. Implement institution-managed online access first. Keep future offline device decryption separate and prohibit automatic fallback.

1. Qualify an authenticated ML-KEM-768 profile and independent peer. Resolve the trust and lifecycle decisions before implementation.
2. Share Rust operations between native backends and browser WASM. Expose a simple JS/TS API without mandatory external services. Document key setup, text, JSON and binary data.
3. Verify bidirectional interoperability, failure handling, recovery and operational limits against the banking criteria in ADR 5. Keep unrelated work secondary.

## Banking integration · enterprise data protection

Build a reusable library for institutions that retain custody of credentials and master keys. Start with synthetic bounded records and a bank-provided adapter. [ADR 3](docs/decisions/0003-enterprise.md) defines scope. The queue controls execution.

1. Preserve the verified KEM baseline. Validate a separate Rust envelope experiment, provider failures, authorization and independent decryption.
2. Integrate a typed web host boundary and compare KMS and PKCS#11 capabilities. Validate real providers only against an approved sandbox.
3. Exercise key rotation, revocation, least privilege and privacy-preserving audit through host policy. Review a versioned interoperable record profile and migration.
4. Evaluate authenticated file streaming with truncation protection, then optional signatures and reviewed post-quantum key transport.
5. Require independent assessment, remediation, provider evidence and explicit owner approval before any deployment claim.

Physical trials are deferred. Messaging is a secondary product track. Its prerequisites remain in force for any release including messaging. Neither is required to exercise the isolated native record experiment.

## Portable library milestones and secondary tracks

0. Establish baseline, boundaries, provider evidence and acceptance gates. Continue vendor and dependency diligence.
1. Deliver a single portable ML-KEM-768 API with fallible entropy, validation, typed keys, native, WASM, TypeScript, workers, Node and CI.
2. Expand official vectors and independent interoperability before considering other FIPS 203 sets, ML-DSA, SLH-DSA, hashes, KDFs and AEAD.
3. Review standards-backed envelopes and hybrids, authenticated negotiation, key lifecycle, rotation, downgrade and legacy read policy.
4. Harden worker integration, packaging, framework compatibility, mobile and browser coverage.
5. Add application APIs, reviewed streaming, CLI and React playground after protocol selection.
6. Fuzz, check bounds and lifecycle properties, commission side-channel, dependency and external assessments.
7. Optimize only against reproducible portable baselines with differential tests.
8. Resolve licensing, naming, release controls, SBOM, artifact signing and migration documentation.
9. Maintain standards, disclosure, dependency and compatibility records.

## Existing SDK release gates for 0.1.0-rc.3

Advance the private ML-KEM-768 SDK from verified RC3 builds to an independently reviewed candidate, then prepare a private 1.0.0 readiness report. Resume eligible work by priority in [the queue](BACKLOG.md). Record evidence and blockers per build in [STATUS.md](STATUS.md).

| Track | Remaining work |
| --- | --- |
| Candidate CI | CI-04 passed for [RC3 at 0fb7c71](https://github.com/davidigza/quantumShield/actions/runs/50641848317). CI-07 confirmed [45daaaa](https://github.com/davidigza/quantumShield/actions/runs/50645652818) still builds RC3. Repeat for any changed candidate. |
| Assessment | AUDIT-01 requires an authorized independent reviewer and agreed scope. For AUDIT-03, resolve each finding and obtain independent retest evidence. |
| KEM decision | REL-10 reconciles the reviewed revision, CI, SBOM and rebuilt digests. Record any blocker to promotion. |
| Devices | DEVICE-01 requires a fresh [Safari run](docs/iphone.md) on RC3. The iPhone 15 Pro result covers RC1 only. DEVICE-02 requires [Chrome on physical Android](docs/android.md). Capture each matching JSON report, model, date, OS and browser versions. |
| Messaging | API-02 starts after owner approval of the [protocol](docs/messaging-options.md) and [API](docs/messaging-api.md). Implement and verify native, WASM, independent peer and negative cases. AUDIT-04 requires independent review, remediation and retest of that scope. |
| Final report | REL-11 combines the KEM decision, both device reports and messaging assessment with final build checks, migration guidance and outstanding risks. Versioning, public guarantees and publication remain owner decisions. |

Track [FacePilot](pilots/ios/README.md) separately from SDK mobile reports. The owner deferred physical tests. Continue independent work on host checks, SDK correctness, interoperability and reproducibility. Keep physical evidence open for release and support decisions.

Keep the [QS01 exchange](security/audit/TEST_EVIDENCE.md#experimental-qs01-manual-exchange) separate from the SDK.

## Experimental 0.1.0 gate

Scope is raw ML-KEM-768 only. Require documented semantics, official vectors, invalid inputs, RNG failure, independent implementation agreement, native and browser exchange in both directions, Worker and Node coverage, reproducible measurements, lint and package checks. Run CI on each claimed platform. Require a second review, verified errata, licenses and advisory closure. Unmet gates block release. Production requires independent audit and remediation separately. No signatures, file encryption, QS01 or hybrid security claims.
