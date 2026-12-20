# Local vault threat model · VAULT-01

Design proposal for local data at rest. RC3 provides [key establishment](../ARCHITECTURE.md) only. Neither the KEM key pair nor a QS01 recipient is a vault. Local authorization does not authenticate a messaging peer, authorize a remote account action or establish sender identity.

## Actors and trust

An attacker may acquire a locked device, copy its storage or backups, replace records, trigger concurrent operations or restore a valid snapshot. A separate case is compromise of the unlocked application, browser origin, OS or provider. The baseline trusts the OS authorization path, the selected provider and the code receiving authorized plaintext. A compromised host can request authorized work, misrepresent intent or retain plaintext. A worker cannot enforce isolation from malicious code at the same origin. Treat hardware backing, biometric-only enforcement and resistance to physical extraction as unverified until individually demonstrated.

The OS or authenticator owns verification. The app supplies an operation request and a display reason selected from a bounded list. Never request, store or transmit biometric samples, templates or matching scores. Never derive keys from biometric measurements, assertion bytes or a PIN. The provider must verify the operation's authorization itself. An app boolean, a recent login or a successful unrelated prompt is insufficient. See [NIST SP 800-63B-4, section 3.2.3](https://pages.nist.gov/800-63-4/sp800-63b.html#biometric_use) for authentication context. This proposal makes no assurance-level claim.

## Key and data flow

| Phase | App and storage | Provider and OS |
| --- | --- | --- |
| Provision | Associate an account and vault with an opaque capability. Persist only a provider reference and public policy metadata. | Provision an independent random key-encryption key (KEK) scoped to that vault and generation. Require the selected policy before activation. Fail closed on entropy or capability failure. |
| Seal | Pass bounded plaintext and object identity. Store the complete encrypted record atomically. | Authorize this write. Generate a fresh random data-encryption key (DEK) per record revision. Use a reviewed authenticated storage profile to encrypt data and wrap the DEK under the KEK. Discard transient keys on every exit. |
| Open | Supply the encrypted record and expected identity from trusted application state. Consume plaintext only after successful release. | Verify policy and authorize the exact operation. Unwrap and authenticate inside the provider. Recheck live state immediately before releasing plaintext. Never return KEK or DEK bytes to the caller. |
| Revoke or rotate | Invalidate outstanding handles and reject new operations on retired generations. | Serialize retirement with release. Stage replacement records, check completeness, commit one generation and invalidate obsolete access. Interrupted work must leave a coherent generation or fail closed. |

Require integrity binding across the ciphertext and wrapped key for account, vault, object, purpose, format, policy version and key generation. Reject unrecognized versions, ambiguous encodings and lengths before prompting. The profile must specify nonce allocation and usage limits. Cross-object substitution must fail even when both objects use the same KEK. Metadata may reveal sizes and access patterns. Keep identifiers minimal and exclude them from diagnostics. Avoid persisting decrypted data in caches, logs, traces and crash reports. Apply [scoped lifetimes](decisions/0002-scoped-sdk.md) to temporary buffers. Caller copies, OS snapshots and runtime memory may outlive cleanup.

## Authorization and recovery tests

Use synthetic records. Each failed operation must release no new plaintext or usable key handle and leave no partial write.

| Scenario | Required outcome |
| --- | --- |
| Cancel, prompt timeout, lock or disposal followed by a late success | Discard the result. Consume authorization at most once and reject a replay against another request. |
| Biometric enrollment changes, platform unavailable, weaker fallback offered | Invalidate affected access when policy requires it. If enforcement cannot be established, reject that policy. Never switch silently to device credentials. |
| Account switch, replaced wrapped key, modified ciphertext or policy | Check against the expected context and fail without distinguishing secret-dependent causes. |
| Two tabs race a write, revocation or rotation | At most one writer commits for the expected revision. If revocation wins, an earlier prompt cannot release output. |
| Valid old snapshot restored | Require a trusted freshness anchor outside the snapshot for anti-rollback. Otherwise disclose the limitation and reject policies requiring rollback protection. |
| Device lost, reset or key invalidated | Assume offline copies still exist. A replacement enrollment creates a new generation and cannot unlock prior records. Without separately authorized recovery, declare the old data unavailable. |

No automatic escrow, recovery principal or remote wipe guarantee. Recovery would require a separately approved identity proof, protected backup, revocation flow and independent review. Deleting a reference alone proves neither remote deletion nor physical erasure. Platform feasibility and a bounded host contract precede any adapter pilot.
