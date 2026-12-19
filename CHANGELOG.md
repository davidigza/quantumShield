# Changelog

## Unreleased engineering checks

* Measure local SDK startup and batched calls in three offline browser engines without an HTTP listener.

* Verify entropy failure and recovery, transfer of public buffers in browser workers and clean shutdown of two installed-package Node workers.
* Check public exports, strict TypeScript rejection cases, a Vite consumer deployed under a subpath, the local npm archive against two fresh builds and third-party license inputs from verified Cargo archives.
* Check the tracked fixtures against four pinned NIST inputs, native API conversions against the pinned provider and direct native agreement with Node OpenSSL.
* Compare installed npm development packages and executable links with locked archive contents before running the browser toolchain in CI.
* Compare Cargo sources to verified archives, generate separate WASM and npm component lists and check repeated interleaved SDK cleanup after callback failures.

## Local snapshot · SDK 0.1.0-experimental.2

* Add withKeyPair, withEncapsulation and withDecapsulation while preserving manual ownership.
* Snapshot validated public inputs, check all Rust truncation lengths and require provider cleanup traits in tests.
* Check scoped lifetimes in two concurrent browser workers, linear memory growth in Node and strict TypeScript consumption of the installed tarball.
* Add dependency policy and a local OSV npm screen. No runtime dependency or wire format change.

## Prior local snapshot · SDK 0.1.0-experimental.1

* Introduce the raw ML-KEM-768 API, bounded TypeScript inputs and explicit disposal.
* Fix standalone WASM entropy configuration and propagate reported random-source failures during encapsulation.
* Add ACVP provider fixtures, cross-runtime and worker tests, package checks and baseline measurements.
* Breaking change from the unpublished prototype. The SDK entry point is initializeKem. The old initialize and Recipient demo is now built separately for apps/web. Rust users of the demo must explicitly enable qs01-demo. Its packet layout is unchanged. KEM ciphertexts and QS01 messages are different formats. Never reinterpret one as the other.
