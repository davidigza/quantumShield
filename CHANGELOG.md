# Changelog

## Unreleased · SDK 0.1.0-experimental.1

* Introduce the raw ML-KEM-768 API, bounded TypeScript inputs and explicit disposal.
* Fix standalone WASM entropy configuration and propagate reported random-source failures during encapsulation.
* Add ACVP provider fixtures, cross-runtime and worker tests, package checks and baseline measurements.
* Breaking change from the unpublished prototype. The SDK entry point is initializeKem. The old initialize and Recipient demo is now built separately for apps/web. Rust users of the demo must explicitly enable qs01-demo. Its packet layout is unchanged. KEM ciphertexts and QS01 messages are different formats. Never reinterpret one as the other.
