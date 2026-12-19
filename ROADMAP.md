# Product roadmap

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

## Current objective after 0.1.0-rc.1

Prepare a reproducible candidate for independent assessment. Use [the queue](BACKLOG.md) for the next eligible checks. Maintain the attribution review, Android procedure and messaging protocol comparison as inputs change. Track physical results per device and build. Keep the [QS01 exchange](security/audit/TEST_EVIDENCE.md#experimental-qs01-manual-exchange) separate from the SDK.

For the KEM candidate, reconcile hosted checks with immutable inputs, close review findings and verify artifact provenance. For messaging, agree on the protocol and API before implementation, then require interoperability and independent review of the expanded scope. Prepare a 1.0.0 readiness decision covering both tracks and supported platforms. Versioning, public guarantees and publication remain owner decisions.

## Experimental 0.1.0 gate

Scope is raw ML-KEM-768 only. Require documented semantics, official vectors, invalid inputs, RNG failure, independent implementation agreement, native and browser exchange in both directions, Worker and Node coverage, reproducible measurements, lint and package checks. Run CI on each claimed platform. Require a second review, verified errata, licenses and advisory closure. Unmet gates block release. Production requires independent audit and remediation separately. No signatures, file encryption, QS01 or hybrid security claims.
