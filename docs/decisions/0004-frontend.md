# ADR 4 · Private frontend integration

Keep the portable RC3 candidate and the enterprise storage format intact. A separate private ESM package re-exports the existing authenticated record client and adds an optional device recipient using platform Web Crypto and the restricted [compact JWE profile](../../packages/frontend/README.md). Use the managed client whenever decryption requires current institutional authorization. The device profile changes custody and permits offline decryption by the holder. It is classical and provides no issuer authentication. No real records, automatic key migration or new distribution guarantees are authorized.

A future change to sender authentication, recovery, supported profiles or device trust requires explicit review and interoperability evidence. See [ADR 3](0003-enterprise.md) for the separate institutional trust model.
