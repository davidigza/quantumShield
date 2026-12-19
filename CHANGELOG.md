# Changelog

## Unreleased · SDK 0.1.0-experimental.2

* Add withKeyPair, withEncapsulation and withDecapsulation while preserving manual ownership.
* Snapshot validated public inputs, check all Rust truncation lengths and require provider cleanup traits in tests.
* Check scoped lifetimes in two concurrent browser workers, linear memory growth in Node and strict TypeScript consumption of the installed tarball.
* Add dependency policy and a local OSV npm screen. No runtime dependency or wire format change.

## Prior local snapshot · SDK 0.1.0-experimental.1

* Introduce the raw ML-KEM-768 API, bounded TypeScript inputs and explicit disposal.
* Fix standalone WASM entropy configuration and propagate reported random-source failures during encapsulation.
* Add ACVP provider fixtures, cross-runtime and worker tests, package checks and baseline measurements.
* Breaking change from the unpublished prototype. The SDK entry point is initializeKem. The old initialize and Recipient demo is now built separately for apps/web. Rust users of the demo must explicitly enable qs01-demo. Its packet layout is unchanged. KEM ciphertexts and QS01 messages are different formats. Never reinterpret one as the other.
