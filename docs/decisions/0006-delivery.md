# ADR 6 · Separate delivery profiles

The owner selected option C on 2026-12-23. Keep the [portable SDK objective](0005-product.md) and develop the profiles in this order.

1. **Managed online**. The institution controls key custody. Require current server authorization for every read. Bind the session to a trusted tenant, principal, record, purpose and policy generation. Fail closed on loss of authority or channel evidence. Never retry through local device decryption. Keep persistent sequence and revision state with the trusted host.
2. **Offline device**. A separate future profile for authorized local decryption. Define recipient enrollment, device custody, authenticated origin, recovery, retirement and migration before implementation. Revocation cannot retract delivered plaintext or prevent offline use of previously issued material while the device retains the applicable keys.

Never reuse credentials or key material across these profiles. Profile choice is an explicit application policy, never a capability negotiated from untrusted input. The [classical trial](0004-frontend.md) is not an offline post-quantum profile. Neither is the [managed read trial](../../experiments/managed-read/README.md) a production SDK.

This decision determines delivery and custody direction only. PQ-08 still needs actual identity and trust policy, allowed suites, downgrade and revocation enforcement, current standards review, provider qualification and independent end-to-end testing for the selected deployment. Preserve the deployment gates in ADR 5.
