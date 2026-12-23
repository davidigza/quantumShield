# Changelog

## Unreleased · portable integration

* Check the synthetic receipt journal against a separate current reference on write, lookup and before native read.

* Persist the synthetic envelope and receipt together and verify scoped lookup after native writer exit.

* Reconcile a lost Firefox write acknowledgment using a separate authorized lookup of the in-memory Rust receipt.

* Bind each synthetic browser format to a distinct authorization scope and authenticated native record purpose.

* Exercise strict UTF-8, compact JSON and binary records in the private Firefox and native Rust trial.

* Extract a private typed browser adapter for synthetic cents with bounded reads and explicit uncertain write outcomes.

* Exercise one-use Firefox submission, native in-memory encryption and separately authorized readback over hybrid TLS.

* Check Firefox synthetic session selection and removal before managed record reservation.

* Bind synthetic Node mTLS reads to a host enrollment and recheck authorization before enqueue.

* Exercise synthetic Rust record delivery and stale-session denial over hybrid HTTPS in Firefox with the private WASM policy.

* Add an opt-in Firefox hybrid TLS loopback test with isolated synthetic trust and a clean-profile rejection control.

* Check restored synthetic authorization state against an independent scope list including revoked scopes before permitting managed reads.

* Reserve managed read sequences across processes in the synthetic online fixture and check revocation again before response dispatch.

* Require an explicit managed-online profile and trusted sequence and revision checkpoints when opening the private read trial. The prior positional connect signature has been replaced.

* Isolate borrowed managed-read payloads from surrounding transport buffers and stop expired requests before dispatch in the private trial.

* Add an isolated managed read trial with a shared native/WASM Rust policy, private TypeScript API, synthetic mutual TLS loopback and three-engine denial tests. RC3 and the enterprise format are unchanged.

* Add a private verified WASM initialization example for pages and workers. Test integrity rejection, retry and single initialization in desktop browsers.
* Compare SHA-256 digests in the native and browser KEM test harness instead of transporting raw shared secrets across process boundaries. Add sha2 as a development dependency only. RC3 archive bytes remain unchanged.

## Unreleased · private frontend

* Add a standalone ESM package for Web Crypto device recipients, restricted compact JWE, explicit IndexedDB enrollment and existing managed record sessions. Keep KEM RC3 and enterprise storage unchanged.

## Unreleased · enterprise experiment

* Add an offline synthetic record panel and exercise rotation, denial, tampering and lost acknowledgements in three desktop engines.
* Record SQLite and observed desktop engine versions in private review evidence. Compare all three engines with locked Playwright metadata.
* Recheck web deadlines and session disposal after decoding replies. Discard expired read copies and treat interrupted write acknowledgements as uncertain.
* Support bank-issued KMS clients per operation. Reject expired or superseded workload leases without automatically resubmitting calls.
* Check borrowed record column lengths before copying and reject malformed reads before acquiring host permits.
* Exercise one SQLite operation namespace for writes and rotations, including duplicate rollback and backup recovery.
* Add native tracked rotation receipts with read-only confirmation of the original and destination contexts after a lost acknowledgement.
* Test SQLite rotation across same-revision substitutions, interrupted writes and lost acknowledgements.
* Change the experimental Rust `Change::rotate` API to require a `RotationStore` and return a single-use `Rotation`. Adapters must verify the exact committed source again during commit.
* Add exact committed-record checks to the private native read interface and synthetic web host. Exercise rollback, competing backup histories and retired identities with SQLite.
* Cancel pending web operations on disposal or deadline. Clear temporary write copies even if the transport never responds. Submitted writes remain indeterminate until reconciled.
* Add optional tracked writes and authorized receipt lookup to the private Rust and TypeScript experiments. An uncertain submission can be checked without resending record data.
* Add current-record reads with host authorization before key access and a second permit held through synchronous plaintext delivery.
* Recheck authorization after audit acknowledgement in the private record guard. Suppress successful key operations if the bank has revoked the session while recording the event.
* Add an optional native adapter that binds a bank-supplied authenticated key service client to a tenant, logical generation and resource.
* Verify the isolated Rust dependency inventory and installed files before compilation in the enterprise checks.
* Add conditional preparation in Rust to compare a requested revision against trusted state before key operations.
* Change the private web experiment to return bytes and revision together. Writes require an explicit creation or revision precondition.
* Distinguish conflicts, known aborts and indeterminate writes in the private TypeScript client. Lost acknowledgements require reconciliation.
* Add single-use native writes and rotations with explicit host transaction outcomes.
* Introduce a private native Rust record library with an externally supplied key provider, authenticated context, fresh data keys, explicit rotation and an opt-in synthetic provider.
* Add a standalone TypeScript host client, Rust and Node interoperability, synthetic desktop browser checks and separate CI. Existing SDK version, archive and public API remain unchanged.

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
