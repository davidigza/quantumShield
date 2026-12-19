# Messaging options · STD-02 · 2026-12-19

This review informs an API draft. No wire protocol, dependency, license choice or compatibility guarantee has been adopted. The [threat model](../THREAT_MODEL.md) allows substitution of public data. A successful exchange with a pasted public key leaves the recipient's identity unresolved. RC1 provides raw ML-KEM-768. Keep QS01 keys and packets isolated.

## Asynchronous device pairs

Signal's [PQXDH revision 3](https://signal.org/docs/specifications/pqxdh/) (updated 2024-01-23, §§2–4) defines asynchronous session establishment. The recipient publishes signed prekeys through a server. Verify signatures and bind both identity keys to the intended parties through an authenticated channel such as an independently checked fingerprint. A valid signature alone cannot establish that association. Manage prekey inventory, single-use consumption, signed-key rotation and eventual deletion of old keys needed for delayed delivery. PQXDH authentication in this revision relies on classical assumptions. Its example Kyber parameter and encodings do not establish interoperability with RC1.

Ongoing messaging requires additional state. Signal's [Double Ratchet revision 4](https://signal.org/docs/specifications/doubleratchet/) (2025-11-04, §§5–7, 8.1 and 8.4) describes a sparse post-quantum ratchet and a hybrid Triple Ratchet, including integration with PQXDH. Pin the exact variant, parameters, serialization and session management behavior for both peers. Bound retention of skipped keys and test delayed delivery, state recovery and key deletion. A PQ handshake by itself does not demonstrate ongoing PQ ratcheting.

[libsignal](https://github.com/signalapp/libsignal) documents Rust internals, a Node bridge, AGPLv3 terms and unsupported external use. The TypeScript interface provides insufficient evidence for a browser WASM path. No dependency or license review, supported third-party binding or independently interoperating implementation was established here.

## Groups including two-member conversations

[MLS 1.0, RFC 9420](https://www.rfc-editor.org/rfc/rfc9420.html) (July 2023, Standards Track, §§5.3, 9.2, 10 and 12) requires credential validation against application identity policy. Define the authentication service, device membership, expiration and revocation handling. Validate signed KeyPackages, normally consume them once, process membership changes through commits and retire obsolete epoch secrets. A delivery service and consistent group state are required even for a two-device test. Check the [errata register](https://www.rfc-editor.org/errata_search.php?rfc=9420) when pinning an implementation. The [informative rendering](https://www.rfc-editor.org/rfc/inline-errata/rfc9420.html) includes verified EID 8031. A full disposition of all reported items remains open.

The original §17.1 suites use classical public-key algorithms. [IETF MLS PQ cipher suites draft 08](https://datatracker.ietf.org/doc/html/draft-ietf-mls-pq-ciphersuites-08) (2026-11-18, §§1–4) proposes ML-KEM and hybrid options with differing signature choices. It is an Internet-Draft with evolving HPKE dependencies. Verify key establishment and signature support separately and pin matching revisions and identifiers before any experiments. Do not silently downgrade.

[OpenMLS](https://github.com/openmls/openmls) lists classical suites and classifies wasm32-unknown-unknown as built on CI without supported target tests. That evidence does not establish a deployed PQ profile, Web Worker operation or Safari support. Both project READMEs are mutable. Record exact provider revisions, feature flags, maintenance and licensing before selection.

## Recommendation and acceptance evidence

Prioritize MLS for a standards-based feasibility review if the application can operate identity and delivery services. For asynchronous pairs with a prekey service, retain Signal as a comparison pending browser and licensing evidence. For an offline copy-and-paste workflow, neither reviewed deployment model is established as a fit. Ask the owner to confirm the service model and authentication requirements before adoption. Keep the messaging release gate open.

For API-01, draft only the host contract for verified device identity, opaque session handles, bounded input and state, explicit disposal, transactional storage and typed failures. Keep secret state in the provider. Specify behavior after reload, storage loss and concurrent tabs. A worker alone cannot guarantee persistence or erasure.

For API-02, require a pinned independent peer exchanging messages in both directions across native Rust and browser WASM. Check identity mismatch, expired credentials or prekeys, unsupported profiles, duplicate and reordered messages, device removal or session replacement, interrupted writes and recovery. Confirm failures leave no partial state or plaintext. Test physical browsers and record exact versions. No peer or provider test was run for this comparison.
