# Hybrid messaging profile review · STD-04 · 2026-12-20

**Recommendation for API-02. Defer adoption.** If the owner selects an identity service and group delivery model, investigate a two-device MLS group using the draft profile 0x0011 first, only if classical signatures meet policy. If post-quantum signatures are required, assess 0x0020 separately. Neither profile is approved for deployment. No change to RC3, QS01, dependencies or the [messaging API proposal](../docs/messaging-api.md) follows from this review.

## Exact comparison

[MLS 1.0, RFC 9420](https://www.rfc-editor.org/rfc/rfc9420.html) is a July 2023 Standards Track RFC. Its §17.1 suites do not define these hybrids. The values below come from [draft-ietf-mls-pq-ciphersuites-08, §§2–3](https://datatracker.ietf.org/doc/html/draft-ietf-mls-pq-ciphersuites-08#section-2), dated 18 November 2026. Treat them as draft-specific. Reconcile the [IANA registry](https://www.iana.org/assignments/mls/) before pinning releases. The RFC Editor’s [informative rendering](https://www.rfc-editor.org/rfc/inline-errata/rfc9420.html) incorporates verified EID 8031. Recheck the [errata register](https://www.rfc-editor.org/errata_search.php?rfc=9420) for other dispositions when selecting a provider.

| MLS suite ID | HPKE KDF | AEAD | Transcript hash | Signature |
| --- | --- | --- | --- | --- |
| 0x0010 | HKDF-SHA256 | AES-128-GCM | SHA-256 | Ed25519 |
| 0x0011 | HKDF-SHA384 | AES-256-GCM | SHA-384 | Ed25519 |
| 0x0020 | HKDF-SHA384 | ChaCha20-Poly1305 | SHA-384 | ML-DSA-44 |

All three use HPKE KEM 0x647a, MLKEM768-X25519. The referenced [draft-ietf-hpke-pq-05, §§4 and 8.2](https://datatracker.ietf.org/doc/html/draft-ietf-hpke-pq-05#section-4) of 6 July 2026 specifies 1,216 public key bytes, 1,120 encapsulation bytes and a 32-byte shared secret. It references [concrete hybrid KEMs draft 03](https://datatracker.ietf.org/doc/html/draft-irtf-cfrg-concrete-hybrid-kems-03). The KEM lacks HPKE authenticated mode. Leave composition, labels, key validation and serialization to the selected protocol provider. An RC3 ML-KEM key or ciphertext cannot be substituted. Appendix A.5 of the HPKE draft uses a different KDF and AEAD pairing from 0x0011. Passing that fixture alone cannot establish MLS agreement.

## Required session behavior

* **Identity.** Apply [RFC 9420 §§5.3 and 10](https://www.rfc-editor.org/rfc/rfc9420.html#section-5.3) to validate credentials, signatures and KeyPackages. Require the host to authenticate the account-to-device binding and enforce expiry and revocation. Ed25519 remains a classical authentication choice in both AES profiles.
* **Binding.** Use the provider's [MLS labels and signed content](https://www.rfc-editor.org/rfc/rfc9420.html#section-5.1.2) and [group context and transcript processing](https://www.rfc-editor.org/rfc/rfc9420.html#section-8.1). Check group, version, suite, epoch, tree and confirmed transcript state before committing changes. The transcript tracks commits. Application messages require their own MLS authentication and generation tracking. For 0x0020 follow draft 08 §2 for serialized SignContent and empty ML-DSA context. Do not introduce a caller-selected digest or label.
* **Updates.** Distinguish [per-sender message key evolution](https://www.rfc-editor.org/rfc/rfc9420.html#section-9) from [epoch transitions via Commit](https://www.rfc-editor.org/rfc/rfc9420.html#section-12). Require a policy for fresh update paths, skipped-key bounds, atomic persistence and old-key disposal. Test device removal and restart across an epoch change. Never retry under an older suite. Retain the [STD-02 service-model decision](../docs/messaging-options.md) for asynchronous prekeys or offline workflows.

## Concrete interoperability blocker

For the AES-256 / SHA-384 / Ed25519 option, three inspected sources give different identifiers for the same descriptive name.

| Evidence | Observed MLS identifier |
| --- | --- |
| MLS PQ draft 08 §3 | 0x0011 |
| [OpenMLS traits source, lines 465–471](https://docs.rs/openmls_traits/latest/src/openmls_traits/types.rs.html#465-471) | 0x004E behind a draft feature |
| [Cisco MLS++ header, CipherSuite::ID](https://github.com/cisco/mlspp/blob/main/include/mls/crypto.h) | 0x0008 |

The last two are mutable source snapshots. No immutable release pair was verified. Treat them as a reason to require explicit wire evidence. Do not patch IDs, translate packets or assume matching draft dependencies. [OpenMLS 0.9.2 platform notes](https://docs.rs/openmls/0.9.2/openmls/#supported-platforms) distinguish native targets from build-only wasm32-unknown-unknown. A traits enum cannot establish working cryptography in a particular backend. No tested native and browser provider pair for these exact suites was identified.

Before implementation, record immutable provider and independent peer revisions, licenses, draft dependency versions, enabled features and actual advertised IDs. Require a native and browser WASM client to exchange KeyPackage, Welcome, authenticated application messages and an update Commit with a separate implementation in both directions. Compare group state through a test-only exporter using synthetic inputs. Exercise mismatched identity, wrong profile, wrong group, stale epoch, duplicate delivery, removed devices and interrupted writes. Require rejection without plaintext or partial persistence. No interop, device or performance test was run for this research record.
