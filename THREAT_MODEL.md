# Threat model v1 · 2026-12-19

## Enterprise record boundary

Assume storage can substitute ciphertext, wrapped keys, revisions and key identifiers. Require trusted context from the host independently of storage and authenticate it during both wrap and content processing. A stale but valid record can pass if the host also trusts a stale revision. Enforce monotonic revisions and atomic writes in the bank. Resolve identities and rights before invoking the provider. Denials, provider outages and integrity failures release no plaintext. Prevent browser clients from choosing provider endpoints, key versions or tenants. The authorized backend sees plaintext and transient data keys. A compromised backend, credential theft, access pattern leakage, malicious administrators and prior plaintext copies require controls outside this experiment. Keep sensitive data out of logs and provider metadata. See [ADR 3](docs/decisions/0003-enterprise.md).

## Scope and trust

Protect the ML-KEM decapsulation key and fresh shared secrets against a network adversary who can record traffic now, substitute public data, request encapsulations and submit chosen ciphertexts. Future quantum adversaries motivate ML-KEM. Security depends on the assumptions of FIPS 203, correct implementation, authenticated recipient key distribution, fresh uniform entropy and a trusted host. Public keys, algorithms, lengths and timing may be observable. The caller must enforce protocol context and key purpose. QS01 is an unaudited demonstration outside the KEM release scope.

## Boundaries and failure cases

| Threat | Control and residual risk |
| --- | --- |
| MITM, sender impersonation, chosen plaintext | Validate key encoding and require separate recipient authentication. Anyone can encapsulate. No sender identity or authenticated channel. |
| Chosen ciphertext and malformed input | Fixed lengths, canonical public key validation, implicit rejection for same-length ciphertexts. A returned secret is never evidence of authenticity. Avoid application-level success or timing oracles. |
| Replay, substitution, downgrade | Single KEM with no negotiation or fallback. QS01 authenticates its header. Replay protection, transcript binding, freshness and key confirmation require a reviewed protocol. |
| Harvest now, decrypt later and key compromise | No forward secrecy with a static recipient. Compromise can expose archived sessions. Rotate affected keys, stop new use, invalidate peers and assess historic exposure. |
| RNG failure, nonce reuse | Fail on reported OS or Web Crypto error. QS01 requests a fresh KEM secret and nonce per message. A malicious or silently degraded entropy source is outside the assurance boundary. |
| Cache, timing, power, JIT, faults | Use upstream implementations. Neither native nor generated code has a timing or fault-resistance assessment here. Physical attacks, compromised OS and hostile runtimes are out of scope. |
| Memory corruption, key leakage | Forbid unsafe in owned Rust, minimize lifetime and zeroize selected buffers. Dependencies, registers, stack, crash dumps and compiler copies remain exposed. No private-key serialization. |
| Denial of service | Reject lengths before expensive work. QS01 caps plaintext at 16 MiB. Rate limits, concurrency quotas and worker cancellation belong to the host. Allocation exhaustion remains possible. |
| XSS, dependency compromise, WASM substitution | Require trusted origin, HTTPS, restrictive CSP, pinned and reviewed artifacts, verified delivery and isolated deployment. An opaque key handle cannot protect against code running in the same realm. No guarantees on a compromised browser. |
| Integration errors | Binary data only, explicit disposal, separate KEM and demo types. A worker reduces UI blocking but is not a trusted enclave. Transferred or copied secrets, JS views, detached buffers and GC complicate erasure. |
| Supply chain | Lock dependencies and review build scripts, npm tarball, generated glue and WASM. Missing provenance, reproducibility or incident response is a release blocker. |
