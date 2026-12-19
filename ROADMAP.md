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

## Experimental 0.1.0 gate

Scope is raw ML-KEM-768 only. Require documented semantics, official vectors, invalid inputs, RNG failure, independent implementation agreement, native and browser exchange in both directions, Worker and Node coverage, reproducible measurements, lint and package checks. Run CI on each claimed platform. Require a second review, verified errata, licenses and advisory closure. Unmet gates block release. Production requires independent audit and remediation separately. No signatures, file encryption, QS01 or hybrid security claims.
