# Changelog

## Private SDK 0.1.0-rc.3

* Remove the WASM name section from the default SDK to eliminate the observed difference across build hosts. Debug traces may show numeric identifiers. The public API, KEM wire format, demo and separate vector harness are unchanged.
* Check the exact release archive even on first local staging. Compare generated SDK bindings with the pinned wasm-bindgen CLI in two clean builds.
* Refresh the mobile diagnostic and dependency evidence. Repeat device tests against this version.

## Private SDK 0.1.0-rc.2

* Rebuild with an alternate Cargo home and keep previous evidence on failed comparisons.
* Remap Cargo registry source paths before web compilation and reject known local paths in the output. Keep RC1 private because it contains a build host path.
* Check the binding generator against reviewed release files and report CI comparison stages separately. The KEM wire format is unchanged.

## Private SDK 0.1.0-rc.1

* Add a local candidate workflow with archive comparison, package tests and interoperability checks.
* Stage an isolated mobile diagnostic from the verified SDK, check WASM bytes and validate the exported JSON. Physical iOS support is still unverified.
* Prepare the independent review brief. No change to the raw ML-KEM-768 wire format.

## Unreleased engineering checks

* Reject changed build metadata on mobile retries and replace the previous download even after a failed check.

* Generate an internal assessment inventory with source and archive member digests and an optional immutable revision check.

* Bind serial native, Node and offline browser measurements to the reviewed SDK archive and preserve separate historical results.

* Check scoped ownership after property replacement, early disposal and thenable failures.

* Add a Node Web Crypto raw-public peer alongside the OpenSSL test peer for native and WASM interoperability.

* Exercise the installed SDK inside a Vite module worker and check the WASM response against the installed package.

* Check scoped callback cleanup and WASM linear memory after warmup on fresh pages in all three browser engines.

* Record the observed wasm-bindgen version and digest for each SDK reproduction.

* Compare installed npm identities and executable declarations against verified package manifests. Test nested mobile deployments and worker load failures in all three browser engines.

* Generate reproducible digest-named mobile ZIPs and reject unexpected files or links in the staging tree.

* Match the consumer tarball and installed files before exercising the Vite SDK build in Chromium, Firefox and WebKit.

* Compare hosted SDK build inputs and archive digest with the checkout and RC1 pin. Generate a private attribution review file.
* Reject scripts, binary entry points and runtime dependency declarations before packing the private SDK.
* Bound report imports and reject duplicate fields.
* Require supplemental rand_core and typenum notices in the internal inventory.
* Add Android diagnostic instructions and regression cases for private report imports.

* License first-party code under Apache-2.0, include LICENSE in the SDK archive and document the GitHub private reporting channel.

* Compare the SDK's selected build inputs against an explicit Git revision during local archive verification.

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
