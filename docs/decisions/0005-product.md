# ADR 5 · Portable post-quantum SDK for banking environments

Accepted product direction, 2026-12-23. This supersedes the priority in ADR 3 while retaining its custody rules and the isolation in ADR 4.

Build QuantumShield as a post-quantum cryptography library with one Rust core, WebAssembly execution in browsers, a simple JavaScript and TypeScript API, and interoperable native backends. Core operations must work without mandatory external services. Design for the highest demonstrable reliability in banking environments.

## Scope and order

1. Preserve the verified ML-KEM-768 baseline. Evaluate reviewed authenticated protocols, maintained providers, errata, key ownership and independent peers before selecting an encryption profile. Do not invent a protocol or silently fall back to RSA.
2. Implement the selected profile once in Rust. Keep WASM bindings thin. Provide documented examples for enrollment, authorized backend delivery, text, JSON, bytes, key rotation, recovery and failure handling. Keep the classical device experiment separate.
3. Validate banking use as an integration of this SDK. Institutional credentials and master keys stay under institutional control. Optional provider adapters must respect bank policy. A bank may require online authorization even though the library runs locally.

## Evidence required before banking deployment

- Verify official vectors, independent interoperability in both directions, malformed inputs and failures on native, WASM and each supported platform. Prove rejection of unauthorized release, cross-tenant substitution, replay and downgrade at the appropriate application boundary.
- Exercise revocation, provider outage, concurrent writes, uncertain commits, recovery and rollback protection. Verify no unauthorized plaintext release, no silent fallback and no duplicate effect after reconciliation. Document remaining trust in the host, key custody and audit retention.
- Define workload, latency percentiles, memory limits, availability and recovery objectives with the institution before qualification. Record repeatable load, endurance, fault and restore results against those agreed thresholds. Local measurements alone cannot establish service availability.
- Require reproducible builds, dependency and advisory review, approved provider evidence, independent security assessment, remediation, retest and explicit release approval. Track missing evidence as open gates.

This decision sets engineering goals. It grants no production, certification, compliance, absolute reliability or availability guarantee. Use synthetic data only.
