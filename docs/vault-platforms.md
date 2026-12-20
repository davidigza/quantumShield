# Local vault platform review · VAULT-02

Reviewed 2026-12-20 for the [local vault threat model](vault-threat-model.md). This is a feasibility assessment. No adapter, device test, hardware guarantee or change to the SDK is included. The earlier Safari KEM report does not exercise any of these APIs.

## Decision for the proposed contract

Keep separate capabilities for user verification, biometric-only enforcement, authorization per operation, enrollment invalidation, hardware protection of each key and hardware enforcement of authorization. An unknown capability cannot satisfy a required policy. Reject unsupported combinations before enrollment. Require explicit permission to use a weaker profile in a new enrollment. Never retry a failed operation with weaker controls.

| Boundary | Local verification | Wrapping and export | Pilot recommendation |
| --- | --- | --- | --- |
| Native Apple Keychain | Current biometric set or broader user presence, depending on item policy | A retrieved secret can enter provider memory. Keychain access control alone cannot establish hardware-only symmetric wrapping. | Evaluate protected retrieval if the policy permits transient native provider access. |
| Native Apple Secure Enclave | Bind access control to a supported private-key operation | Protected private-key operations do not establish that derived secrets or decrypted DEKs stay in hardware. | Require a documented storage profile and exact operation support before adoption. |
| Android Keystore | Strong biometric authorization per key operation is configurable. Verify hardware enforcement separately. | A generated KEK can remain in Keystore. Decryption output can enter provider memory. StrongBox availability varies. | First candidate for a native KEK pilot if the owner accepts transient provider access to DEKs. |
| Browser WebAuthn | Required user verification can be satisfied by a PIN. | The credential signs assertions. Optional PRF results are exposed to client code. | Consider authentication separately. Reject a biometric-only or hardware-confined vault requirement for this path. |

A non-exportable KEK does not make the entire operation hardware-confined. Trace every DEK and plaintext buffer. Never return raw keys to the app. A native provider operating in the app process remains exposed to compromise of that process. Cross-platform interoperability here means consistent policy rejection and lifetime rules. Never assume that handles or wrapped records transfer across providers or devices.

## Apple native boundaries

* Apple's [Keychain data protection guide](https://support.apple.com/guide/security/keychain-data-protection-secb0694df1a/web) describes device-bound storage with `kSecAttrAccessibleWhenPasscodeSetThisDeviceOnly`. Removing or resetting the passcode can make these items inaccessible. A passcode prerequisite is distinct from allowing passcode fallback for an operation.
* [biometryCurrentSet](https://developer.apple.com/documentation/security/secaccesscontrolcreateflags/biometrycurrentset) invalidates an item when enrolled Touch ID fingers change or Face ID is re-enrolled. [userPresence](https://developer.apple.com/documentation/Security/SecAccessControlCreateFlags/userPresence) permits either biometrics or a passcode. Reject that broader flag for biometric-only policy. Require the protected operation itself to succeed. A separate authentication callback cannot authorize an arbitrary subsequent read. Test context reuse and lockout on each target.
* The [Security framework example](https://developer.apple.com/documentation/security/protecting-keys-with-the-secure-enclave) describes generated P-256 private keys and the distinction between retrieving key bytes and invoking protected operations. Scope that example to its API. CryptoKit separately documents [SecureEnclave.MLKEM768.PrivateKey](https://developer.apple.com/documentation/cryptokit/secureenclave/mlkem768/privatekey). Neither establishes arbitrary AES KEK import or non-exporting DEK wrapping for this vault. Keep KEM and vault capabilities independent.

The Apple guides are living references. Minimum OS, SDK availability, hardware generation and support for the exact access-control combination remain open. Native functionality cannot be inferred from Safari support.

## Android native boundaries

* For a proposed API 31+ pilot, require user authentication and use `setUserAuthenticationParameters(0, AUTH_BIOMETRIC_STRONG)` with enrollment invalidation enabled. The [builder reference](https://developer.android.com/reference/android/security/keystore/KeyGenParameterSpec.Builder) documents the API 30 authorization method and invalidation on a newly enrolled biometric or removal of all biometrics under the relevant per-use policy. Do not promise detection of removing one of several enrollments. Reject policies requiring every enrollment change unless proven separately.
* Bind the authorized cipher operation to [BiometricPrompt.CryptoObject](https://developer.android.com/identity/sign-in/biometric-auth). Complete only the operation returned for that request. Reject device credential fallback, cached authorization windows and late results for a strict per-use biometric request. The adapter still owns record context, cancellation and commit checks.
* [Android Keystore](https://developer.android.com/privacy-and-security/keystore) documents optional StrongBox from API 28 and AES-256 support in its algorithm subset. Check the actual KEK configuration, including allowed operations, mode and padding. Require the StrongBox feature, request StrongBox explicitly and fail on unavailability when mandatory. A trusted execution environment is a different policy. Inspect [KeyInfo](https://developer.android.com/reference/android/security/keystore/KeyInfo) for `getSecurityLevel()` and `isUserAuthenticationRequirementEnforcedBySecureHardware()`. The method reference marks the former as API 31, so use that runtime floor despite the overview mentioning target SDK 29. These local checks do not provide remote attestation.
* A provider may use its protected KEK for a reviewed wrapping operation. Verify both directions with the exact provider before asserting support. Treat the unwrapped DEK as exposed to native provider memory unless a separate end-to-end hardware path is demonstrated. Do not assume support for arbitrary key import, a specific wrapping transformation or Android hardware-backed ML-KEM.

## Browser boundary

The [W3C WebAuthn Level 3 Recommendation, 25 August 2026](https://www.w3.org/TR/2026/REC-webauthn-3-20260825/) is the specification baseline. Sections 4 and 7.2 distinguish user presence from verification. Require verification and validate the assertion, including challenge, origin, relying party ID hash, credential binding, flags and signature. A valid UV flag does not identify a biometric modality, guarantee a new biometric prompt or detect enrollment changes. Section 6.1.3 describes backup eligibility and state. These flags cannot prove hardware backing. An assertion alone cannot unwrap an arbitrary data key.

Section 10.1.4 describes the optional PRF extension. Treat absent results as unsupported. Returned bytes are available to the origin and must stay out of reports, logs and network messages. This review does not authorize using those bytes for key derivation. A same-origin worker cannot isolate secrets from a compromised origin. Check [W3C issues and errata](https://github.com/w3c/webauthn/issues) again before implementation. This review does not claim exhaustive errata coverage or a browser support floor.

## Required physical evidence before any support claim

Use synthetic records and dedicated test devices. Do not alter personal enrollment or passcodes. Record model, OS build, native SDK or browser version, provider, requested policy, observed capability and result. Exclude biometric data, credential IDs, key bytes, assertion bodies and stable device identifiers.

1. On a dedicated native Apple device, test Face ID re-enrollment or Touch ID changes, failed matching, cancellation, lockout, attempted passcode fallback, context reuse and loss of the device-bound item. Test each key operation separately from a successful prompt.
2. On Android, compare StrongBox, TEE-only and unavailable configurations. Capture actual security level and hardware enforcement. Test a new enrollment, partial removal and removal of all enrollments separately. Require a second authorized operation after a successful first use.
3. In Safari and Chrome with real authenticators, compare PIN and biometric UV, backup-eligible and device-bound credentials, missing PRF support, origin mismatch and replayed challenges. Confirm that none upgrades to a strict hardware or biometric capability.
4. Across adapters, race cancellation, expiry, account switch, lock, revocation and disposal against a delayed result. Test replaced ciphertext, interrupted writes and recovery on a replacement device. Every denied operation must release no new plaintext or usable handle and leave no partial commit. Fresh enrollment must not restore previous records automatically.
