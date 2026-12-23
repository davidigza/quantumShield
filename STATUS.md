# Engineering status · 2026-12-23

## PQ-32 · journal restore and independent reference

In experiments/managed-read, sh build.sh and Node journal-test.mjs, recovery-test.mjs, authority-test.mjs, receipt-test.mjs and test.mjs passed. The first alias test exposed acceptance of the same file as both databases. Device and inode checks now reject that case. Missing files, stale primary and altered ciphertext failed closed. An injected second-insert failure left no conflicting commit. Two native writers yielded one confirmed receipt. Firefox browser-tls/check.sh --loss, --formats and --records passed. The [restore check](experiments/managed-read/README.md) assumes a separately preserved current reference. Coordinated rollback, institutional custody and independent assessment remain open.

## PQ-31 · scoped receipt after native process exit

In experiments/managed-read, sh build.sh and node journal-test.mjs passed. The writer received SIGTERM after storage. Fresh processes confirmed one matching receipt, rejected another purpose and operation, and left the database unchanged on lookup. Duplicate creation failed. The browser-tls/check.sh --loss, --formats and --records runs confirmed post-exit denial and authorized lookup from Firefox. Node test.mjs passed. The [trial](experiments/managed-read/README.md) assumes trusted intact SQLite storage and a surviving host session. Provider keys remain ephemeral. Institutional custody, recovery, identity and provider qualification remain open under PQ-08.

## PQ-30 · lost acknowledgment reconciliation

In experiments/managed-read, sh build.sh passed including native duplicate and cross-purpose receipt tests. Node receipt-test.mjs, formats-test.mjs, cents-test.mjs and test.mjs passed. Firefox check.sh --loss under browser-tls observed one dropped acknowledgment and two positive lookups around a denied duplicate, then read the original JSON. Unknown operation and removed lookup grant remained indeterminate. Both --formats and --records passed. The [receipt](experiments/managed-read/README.md) shares the ephemeral row lifetime. No restart guarantee or institutional journal qualification. PQ-08 remains open.

## PQ-29 · format-specific authorization

In experiments/managed-read, sh build.sh verified four matching and twelve mismatched native purposes for identical plaintext. Node formats-test.mjs and cents-test.mjs passed. Both sh browser-tls/check.sh --formats and --records passed, including wrong-format creation and read before successful use. Node test.mjs also passed. The [fixture mapping](experiments/managed-read/README.md) is synthetic. It does not validate business schemas or resolve PQ-08 institutional identity, policy, custody or provider qualification.

## PQ-28 · bounded application formats

In experiments/managed-read, sh build.sh, node formats-test.mjs, node cents-test.mjs, sh browser-tls/check.sh --formats, sh browser-tls/check.sh --records and node test.mjs passed. Firefox 162.0.1 exercised separate Unicode, serialized JSON and 200-byte binary round trips with native encryption and WASM-gated delivery over hybrid TLS. The [adapter](experiments/managed-read/README.md) assumes a trusted external schema. Its 200-byte limit is specific to this fixture. PQ-08 remains open for institutional policy and provider qualification.

## PQ-27 · typed Firefox integration

In experiments/managed-read, `sh build.sh`, `node cents-test.mjs` and `sh browser-tls/check.sh --records` passed. Firefox 162.0.1 used the compiled submitCents and centsHost adapter for one creation and one WASM-gated delivery. The host observed 200 then 403 for read and replay. Node mock tests covered invalid amounts, scope and sequence mismatches, malformed JSON, body bounds, HTTP rejection and ambiguous writes without retries. The [example](experiments/managed-read/README.md) is private and limited to synthetic cents. PQ-08 still needs institutional identity, policy and provider qualification.

## PQ-26 · Firefox submission and native readback

In experiments/managed-read, `sh build.sh` and `sh browser-tls/check.sh --records` passed. Firefox 162.0.1 completed eleven verified hybrid handshakes. One create and one read succeeded. Unauthorized submission, wrong size and overwrite failed. The callback matched the browser-generated value. The clean profile rejected the certificate. Node authority-test.mjs verified revocation during a deferred producer using a controlled promise. Recovery, binding, loopback, test.mjs and peer.sh passed. The native provider and row are ephemeral. PQ-08 remains open for institution-approved identity, policy, custody and provider evidence.

## PQ-25 · Firefox session selection

`sh experiments/managed-read/browser-tls/check.sh --records` passed on Firefox 162.0.1 with seven verified full hybrid connections, two markers, one native delivery and four denials. Missing cookie, absent grant, stale replay and removed grant all failed. The fresh sequence assigned to a different session remained unused. The clean profile rejected the certificate. The --firefox regression and all three PQ-20 negative controls passed. Host selection simulates login. PQ-08 requires an approved institutional identity source, policy and qualified deployment provider.

## PQ-24 · synthetic host identity binding

In experiments/managed-read, `node binding-test.mjs`, `node loopback.mjs`, `node test.mjs` and `sh peer.sh` passed. A second trusted TLS client reached the application and was denied before native invocation. Each enrollment field mismatch and authority outage preserved the initial sequence. A generation change during production denied enqueue, cleared the buffer and consumed the sequence. The bound client completed native-to-Node WASM delivery. Both Go/Node roles and three simulated browser policies passed. These checks cover an ephemeral host mapping only. Firefox client identity, real policy authority and provider qualification remain open under PQ-08.

## PQ-23 · Firefox managed read

The [managed trial](experiments/managed-read/README.md) passed build.sh and browser-tls/check.sh --records on macOS. Firefox 162.0.1 completed three full TLS 1.3 X25519MLKEM768 handshakes for the marker, HTTP 200 record and HTTP 403 stale retry. One native invocation, one WASM-authorized callback and cleared borrowed bytes were verified. The clean profile generated one certificate alert. The --firefox regression, authority-test.mjs, recovery-test.mjs and test.mjs also passed. Modules are supplied locally. The grant is fixed and client identity remains unverified. PQ-08 still needs an approved identity binding, deployment policy and qualified provider.

## PQ-22 · Firefox authenticated loopback transport

On macOS, `sh experiments/managed-read/browser-tls/check.sh --firefox` passed Go vet, build and all three PQ-20 negative controls. Firefox 162.0.1 reported TLS 1.3 and the expected issuer. The Go peer recorded two hybrid offers, one full X25519MLKEM768 handshake, one marker response and one certificate alert from the clean profile. Temporary profile removal passed after separating the test home from profile storage. Earlier macOS-protected Downloads and Library directories remain under target/qs-firefox-hjGcqZ without the two test profiles. This supersedes the pending positive transport check in PQ-21. PQ-08 still needs institutional identity, policy, provider qualification and independent integration evidence.


## PQ-21 · synthetic restore admission

`node experiments/managed-read/recovery-test.mjs` rejected backups predating a consumed sequence, revision advance or revocation and rejected incomplete or duplicate trusted scope lists. A matching backup retained revocation, allowed a fresh read on another scope and refused its replay. The controlled exercise assumes an independent, current reference and trusted storage during recovery. The host must route restores through [restoreAuthority](experiments/managed-read/README.md). Live opens do not detect filesystem rollback. No external authority service or key recovery was exercised.

`node experiments/managed-read/authority-test.mjs` and `node experiments/managed-read/test.mjs` passed including the two-process test, local Node mutual TLS path and simulated policy in all three desktop engines. Positive browser trust remains pending. PQ-08 still needs deployment-specific trust, authorization policy and product provider evidence.

## PQ-20 · desktop TLS negative control

`sh experiments/managed-read/browser-tls/check.sh` passed on macOS with the pinned Go 1.26.12 test peer and local browser permission after sandbox launch denial. Chromium 161.0.8219.4 and Firefox 162.0.1 each offered TLS 1.3 and X25519MLKEM768 once. WebKit 27.2 did so twice. Each observed ClientHello resulted in a remote certificate alert. Firefox reported a generic navigation error, so the test requires the server-side alert count as well. Zero accepted handshakes and zero HTTP responses. The [test description](experiments/managed-read/README.md) distinguishes this negative control from the authenticated Go and Node exchange. No trust exceptions or changes to RC3. A verified positive browser session and PQ-08 product provider qualification remain open.

## PQ-19 · synthetic online authorization across sessions

[Managed read authority](experiments/managed-read/README.md) now reserves a sequence in SQLite before invoking the native test producer and rechecks the grant at synchronous response enqueue. `node experiments/managed-read/authority-test.mjs` admitted exactly one of two competing processes. A child exited with code 17 between reservation and response. Its reservation persisted and replay was denied. Revision changes, later claims, revocation, provider failure and full-width counters passed.

`node experiments/managed-read/test.mjs` confirmed one native invocation across two clients presenting the same initial checkpoint. The Node TLS integration and the simulated Chromium, Firefox and WebKit policy cases passed. `node experiments/managed-read/loopback.mjs` and `sh experiments/managed-read/peer.sh` passed including both Go and Node transport roles. An intact authority database and a trusted mapping from the single authenticated peer to the test grant are assumed. No production trust anchors, persistent master keys or protection against restoring the authority itself from stale backup. PQ-08 remains open.

## PQ-18 · owner-selected delivery order

[ADR 6](docs/decisions/0006-delivery.md) records two profiles, managed online first. Updated [private API and example](experiments/managed-read/README.md). Rust and TypeScript require explicit managed-online selection and a positive trusted revision floor. Restored sessions reject old revisions and consumed sequences before transport dispatch. This depends on independent, durable host checkpoints and does not implement offline decryption.

`sh experiments/managed-read/build.sh` passed three native tests, frozen builds, Clippy, binding generation and strict TypeScript. `node experiments/managed-read/test.mjs` passed Node WASM, native synthetic read over local mutual TLS and simulated policy in Chromium 161.0.8219.4, Firefox 162.0.1 and WebKit 27.2. No RC3 changes. PQ-08 still needs implementation-specific identity, revocation and downgrade policy and provider acceptance. The owner decision on order is settled.

## PQ-17 · managed read payload isolation and dispatch deadline

Reproduced a one-byte subview exposing its 16-byte backing store to the callback. A synchronous 15 ms authority check also triggered one dispatch despite a 3 ms budget. The adapter now copies only the bounded payload into an exact-length array, clears the transport view before release and checks the monotonic deadline before dispatch. The added matrix checks zero late dispatches, intact adjacent bytes, shadowed length, cleanup after exceptions and disposal from a callback. Clearing remains best effort and cannot erase retained copies.

`sh experiments/managed-read/build.sh` and `node experiments/managed-read/test.mjs` passed on Node 24.22.0, native Rust with local mutual TLS, and the simulated browser policy in Chromium 161.0.8219.4, Firefox 162.0.1 and WebKit 27.2. No RC3 input changed. PQ-08 remains gated on product decisions and provider qualification.

## PQ-15 and PQ-16 · independent transport and standards evidence

[Independent transport instructions](experiments/managed-read/README.md) and [admission evidence](research/pq08-admission.md). The machine had no Go on PATH. The official archive checksum matched both the developer download list and the HTTPS manifest. Go 1.26.12 was unpacked into ignored project-local target only. After sandbox listener denial, `sh experiments/managed-read/peer.sh` passed on loopback with Node/OpenSSL and Go acting in both roles. Three deliveries succeeded, while three disallowed connections failed. Repeated the mutual TLS and policy suites after refactoring the fixture, including the three desktop engines. The initial web errata lookup failed. Direct retrieval of the RFC Editor bulk data supported a dated review of six RFCs. This evidence does not establish Rust TLS availability or the browser-facing negotiation. PQ-08 remains open pending delivery and custody approval and product provider qualification.

## PQ-11 through PQ-14 · online read trial

Local prototype only. [Usage and commands](experiments/managed-read/README.md) and [PQ-08 admission analysis](research/pq08-admission.md). The working assumption is a server-authorized read for one synthetic record. Profile selection remains open. The browser does not prove TLS negotiation.

`sh experiments/managed-read/build.sh` passed native tests, frozen builds, native and WASM Clippy, pinned binding generation and strict TypeScript after specifying the compiler source root. The isolated lock has no registry checksums outside the existing two locks. Frozen cargo-deny passed with unused license allowances. `node experiments/managed-read/loopback.mjs` and `node experiments/managed-read/test.mjs` passed with local listener permission after sandbox EPERM. Observed X25519MLKEM768 in Node 24.22.0/OpenSSL 3.5.8 with mutual classical certificates. The native Rust test row and Node WASM client integrated over loopback. Chromium 161.0.8219.4, Firefox 162.0.1 and WebKit 27.2 ran policy scenarios with simulated transport. Scope, replay, rollback, invalid response, expiry, cancellation and authorization loss were covered within a session. No persistent replay or online service guarantee.

The RC3 pinned archive verify-only check and records review --check still match. Frozen isolated core tests, Node interop and six queue tests passed. No credentials, real bank or cloud services were used.

## PQ-02 through PQ-10 · 2026-12-23 local checkpoint

Working tree based on 4b4f57a. No publication or approved profile. Local verification only. The previous enterprise report has been refreshed.

* PQ-02/08. [Profile comparison](research/pq-profiles.md) covers TLS 1.3, CMS and HPKE with sources, admission checks and known errata gaps. RFC 10024 supersedes the earlier TLS draft. Prefer server-authorized online reads where current revocation is required. Offline object custody needs a separate decision. PQ-08 and BANK-48 await a reviewed authenticated delivery profile, authority and lifecycle policy, provider qualification on both targets and independent peer evidence. RSA fallback remains out of scope.
* PQ-03. `node research/tls-probe.mjs` passed with local loopback access after sandbox EPERM. Two server-authenticated TLS 1.3 connections negotiated X25519MLKEM768, rejecting wrong host, missing trust, classical-only group and TLS 1.2. Classical certificate, synthetic data and one provider only.
* PQ-07. `python3 research/cms-probe/check.py` passed on OpenSSL 4.1.0. [CMS evidence](research/cms-probe/README.md) includes one 73,728-byte round trip and four controlled rejections. Neither probe authenticates a bank user or qualifies Rust/WASM protocol support.
* PQ-04. `python3 -B security/records_review.py` and `--check` passed, draft b0b5250c6a2106f929f19f70189a8b5540cc58e2a46bcfe7d629e770f38c9269. With the local wasm-pack cache accessible, `python3 -B scripts/reproduce_sdk.py --candidate dist/quantumshield-sdk-0.1.0-rc.3.tgz --expected-sha256 ea0946273ae1d22350a235e435706fb5b287b29e791c10977c18bcb69548b934` matched both builds and all eight members. The initial sandbox run could not use the helper cache. The separate CLI test needed the reviewed binary on PATH. `PATH="$PWD/target/verified-tools/wasm-bindgen-0.2.130:$PATH" python3 -B scripts/test_name_trial.py` passed both builds.
* PQ-04/06. `cargo fmt --all --check`, isolated `cargo test --frozen -p quantumshield-core`, frozen workspace tests, all-target Clippy and Rustdoc passed with default and all features. Frozen WASM core and workspace builds and both WASM workspace Clippy configurations passed. `target/security-tools/bin/cargo-deny --frozen check` passed cached checks with existing duplicate cpufeatures and crypto-common warnings. `python3 -B security/verify_npm.py`, inventory, SBOM, CBOM and local attribution checks passed. Test-only sha2 0.11.3 adds block-buffer 0.12.2 to the lock. Native test pipe and Playwright exchanges now compare endpoint SHA-256 digests of ephemeral secrets. No protocol confirmation or memory erasure guarantee follows.
* PQ-05/09. [Verified initialization](examples/verified-kem/README.md) passed strict TypeScript and page/worker tests in three engines. Added these commands to portable CI. Rebuilt stale attribution via `python3 -B security/review_bundle.py dist/quantumshield-sdk-0.1.0-rc.3.tgz` and refreshed `python3 -B scripts/audit_inventory.py`. Final draft SHA-256 399797f4b875d4c798540ffb731ee6df5ed598e73cf21e47c563af541dcd93b8, revision UNVERIFIED. The probes remain outside the package. External CI, current advisory refresh, physical devices, approved sandbox, independent audit and release approval remain open.
* PQ-06/09/10. With PLAYWRIGHT_BROWSERS_PATH set to the absolute target/browsers path, `npm run build:vectors`, `npm run test:kem`, `npm run test:browsers`, `npm run test:package -- --browser --candidate-dir=dist`, `npm run test:lifecycle`, `npm run test:diagnostic` and `npm test` passed. Chromium 161.0.8219.4, Firefox 162.0.1 and WebKit 27.2 passed vectors, native and Node peer agreement, workers and isolated shared-input checks. Corrected the initial missing slash in the test URL. Shared buffers require caller synchronization throughout each copy. No concurrent mutation guarantee. Node 24.22.0 Web Crypto ML-KEM remains experimental.

## PQ-01 · product priority, 2026-12-23

[ADR 5](docs/decisions/0005-product.md) supersedes the previous ordering. PQ-02 is next. Banking qualification remains open. The earlier records report predates the architecture documentation update and must be regenerated before reuse. No runtime or release change.

## FRONT-01 · frontend integration, 2026-12-23

Owner-requested local deliverable. See the [usage guide](packages/frontend/README.md), [runnable handoff](packages/frontend/example.mjs) and [ADR 4](docs/decisions/0004-frontend.md). Build with `sh packages/frontend/build.sh`. Tested local archive SHA-256 ccba39e4de6e3d141421403ac0c043cdd749cd8de39fb32e7c12c54c7877e740. No publication or changes to the RC3 candidate or enterprise storage.

`node packages/frontend/test.mjs` passed on Node 24.22.0, Chromium 161.0.8219.4, Firefox 162.0.1 and WebKit 27.2. Seven-file package allowlist, clean offline install, strict TypeScript, Vite, wrong key, malformed input, all five modified components, byte limits, Unicode, duplicate and missing slots, browser reload and bidirectional independent Node crypto API tests passed. TypeScript initially inherited a parent configuration and Firefox refused offline navigation. The test now isolates compiler options and fulfills the sole page locally, aborting other requests. The peer exercises a separate implementation path, without establishing independent provider assurance. `node enterprise/web/test.mjs`, `npm run test:package` and `python3 -B security/records_review.py --check` passed. The records report excludes this new package.

Remaining frontend work for deployment depends on the consuming application. Define authenticated enrollment, key replacement, sender identity and replay controls, and decide recovery and multi-device policy before using real data. Dedicated framework and physical device checks, external review and release authorization remain outstanding. No claim of post-quantum protection for JWE. Use managed reads where decryption must depend on current server policy.

## BANK-01 · organization-managed record protection

The owner selected [ADR 3](docs/decisions/0003-enterprise.md). Updated the roadmap, queue, architecture, threat model, AGENTS.md, six role profiles and the local goal template. The six work queue tests passed. The owner reactivated the external goal during this work. Its original text still points to ROADMAP.md and starts with the KEM. The management interface cannot edit the objective in place. The repository template has no scheduling effect.

### BANK-40–46 · local demonstration and evidence index

Local work on main after 4b4f57a. No commit, release, provider qualification or independent assessment. The internal demonstration is complete. Streaming, authenticated bank key transport and a signed action profile remain blocked under BANK-47–49.

* BANK-40 · [Flow tests and assumptions](enterprise/FLOW.md). Frozen Rust synthetic tests, including restart, passed. SQLite recovery assumes a surviving provider and reliable external authority. The callback tests do not establish durable audit retention.
* BANK-41 · [Offline qualification and commands](research/local-extensions/README.md). ML-KEM-768 passed 80 ACVP cases each in native and WASM and bidirectional peer checks. The isolated ML-DSA-65 probe used two APIs on the same OpenSSL provider. No integrated transport, signature or file profile. See BANK-47–49 for prerequisites.
* BANK-42/43 · [Integration and demo script](enterprise/README.md). Run `sh enterprise/demo.sh` to open the panel. The automated `sh enterprise/demo.sh --test` passed on Chromium 161.0.8219.4, Firefox 162.0.1 and WebKit 27.2 offline. The scenario uses a volatile serial Rust host and simulated policy. The interactive window was not manually assessed. No claims about real credential custody, hardware isolation or permanent revocation of previous copies.
* BANK-44/46 · [Method](research/local-perf/README.md) and [results](research/local-perf/RESULTS.md). After the clean correctness checks, `python3 research/local-perf/run.py >target/local-perf.jsonl` measured four sizes from 64 bytes through 1 MiB. At 4096 bytes median encryption and decryption took 22.167 and 21.625 microseconds including synthetic wrapping and unwrapping. SQLite timings use a separate in-memory process.
* BANK-44 · `cargo test --frozen -p quantumshield-core`, `npm run test:package` and `npm run test:lifecycle` passed with existing portable artifacts. RC3 clean install, eight-file allowlist, workers and Vite passed. No portable build inputs changed. `target/security-tools/bin/cargo-deny --manifest-path enterprise/records/Cargo.toml --config deny.toml --frozen check` passed using cached data with an unused Unicode-3.0 allowance warning. An initial unsupported --disable-fetch option was removed. Current advisories, errata, CI and third-party provenance require external verification.
* BANK-45 · Final scoped clean copy via `python3 -B security/records_review.py` and `python3 -B security/records_review.py --check` matched SHA-256 a5f11cc4783aeee81be8e716c64f0df2b4214b47591526350cbe4061af0d247a. Includes inventory, offline npm verification, Rust formatting, frozen builds, Clippy, tests, Rustdoc, strict TypeScript, Node and three desktop engines including the panel. UNVERIFIED means working files without commit binding. Research and performance scripts are outside this report. Six queue tests passed. BANK-08/11, physical devices, messaging and release decisions remain open.

### BANK-39 · local baseline, 2026-12-23

Nine tests passed with `python3 -B security/test_records_review.py`. The first isolated enterprise check failed. With desktop browser access, `python3 -B security/records_review.py --revision 4b4f57a7fb14edc064176559010691c5e2a565dc` and the same command with `--check` passed (SHA-256 e0ee518fe533e8c30bc269a7967a3dba7eff22289e55171510092c9b412ebf63). SQLite 3.54.1, {'chromium': '161.0.8219.4', 'firefox': '162.0.1', 'webkit': '27.2'}. This covers scoped baseline files only, before local demo changes.

### BANK-38 · web reply cancellation

Reproduced an expired read escaping synchronous reply inspection in `node enterprise/web/test.mjs`. An intermediate fix still returned success when expiry was queued during decoding. The client now keeps cancellation active through the handoff microtask, rechecks before settlement and clears discarded read copies. Strict TypeScript and all sixteen immediate and queued deadline and disposal cases passed across the four actions. The tests verify cancellation, one submission, no result data on failure and cleared borrowed write buffers. The synthetic Rust bridge also committed revision seven while the submitting client closed during acknowledgement. A second client recovered the receipt without replay in Node, Chromium, Firefox and WebKit.

The clean-copy `python3 -B security/records_review.py` run passed. Its `--check` matched local draft SHA-256 `87d15189a0fc273c24bfb19bc27c5274fedf2a332ebd9d3a11d2963a0d0f5a3b`. Revision remains UNVERIFIED. Local cancellation cannot undo commits, erase transport copies or revoke data already delivered. Physical devices remain deferred. BANK-08 needs an approved provider, sandbox, identity and custody policy. BANK-11 still requires independent assessment.

### BANK-37 · bank-issued workload sessions

Added optional kms::Leased and ClientLease to the private native adapter. A bank callback supplies one authenticated client per operation. The adapter checks current authority before dispatch and after successful responses. Offline tests exercised stale generations, acquisition outage, renewal while retaining the record key, independent user revocation, provider failure and replacement during both operations. Counters confirmed no redispatch and release of acquired handles. The bank still enforces expiry at dispatch, account and service pinning, credential protection, transport retry policy and final authorization. Discarding a response cannot undo service effects.

Nine tests passed with `cargo test --frozen --test kms` and two examples with `cargo test --frozen --doc` in enterprise/records. All-feature all-target Clippy passed with warnings denied. The clean-copy `python3 -B security/records_review.py` run passed including Node, Chromium, Firefox and WebKit. Its `--check` matched local draft SHA-256 `e8c425e944955c23b953c1d8480229a75bbfa0057940f2ac27fae80999e09869`. Revision remains UNVERIFIED. BANK-08 needs an approved provider, sandbox, identity and custody policy for real renewal evidence. BANK-11 still requires independent assessment.

### BANK-36 · bounded database reads

Reproduced eight unexpected permit acquisitions for four malformed inputs across both transactional read paths with `cargo test --frozen --features synthetic --test transaction malformed_reads_stop_before_permit_acquisition` in enterprise/records. The same test now records zero permit acquisitions, key calls or deliveries. The new Envelope::from_columns checks the lengths of all three borrowed fields before allocating vectors. The SQLite tests use it for reads, rotation and recovery. The host still owns initial request authorization and driver allocation limits. Valid lengths do not authenticate a record.

Thirteen focused tests and standalone restart passed with `cargo test --frozen --features synthetic --test guard --test transaction --test journal --test restart`. All-target all-feature Clippy passed with warnings denied. The clean-copy `python3 -B security/records_review.py` run passed including Node, Chromium, Firefox and WebKit. Its `--check` matched draft SHA-256 `71bfaf3c90555179e70341db03a9bce3557cf89469133f9c1a7ab65ffdc37d59`. The revision remains UNVERIFIED. Next external steps are provider and sandbox approval under BANK-08 and independent assessment under BANK-11.

### BANK-35 · shared operation uniqueness

The SQLite test host now stores a single record image and a shared receipt table keyed by operation ID. A write ID reused for rotation and a rotation ID reused for a write both returned Conflict with identical before and after snapshots. Lookups filter by principal and operation kind. At the correct revision, the former key generation could not overwrite the rotated row. A fresh write with the new generation succeeded. A backup retained the complete history and both types of receipt. This supersedes the separate-table limitation in BANK-34 for the synthetic fixture only.

From enterprise/records, `cargo test --frozen --features synthetic --test receipt --test journal --test restart` passed five tests and the standalone restart check. All-feature all-target Clippy passed with warnings denied. The clean-copy `python3 -B security/records_review.py` run passed including Node, Chromium, Firefox and WebKit. Its `--check` matched local draft SHA-256 `b7a815fe426c7614745178bd571b102388d321771c3df566414e60e921fdb37e`. Revision remains UNVERIFIED. The test assumes one record, static authorization, retained receipts and intact external authority. BANK-08 needs an approved provider, sandbox, identity and custody policy. BANK-11 requires independent review.

### BANK-34 · native rotation reconciliation

The private Rust API now accepts a session-bound RotationJournal through TrackedRotation. Confirmation checks the original operation and complete source and destination contexts. A probe that panics on source access or mutation confirmed a successful lookup without either callback and rejected mismatches, including a different original key version leading to the same target. SQLite recovery now uses this interface after writer exit. The host still owns authorization, exact source comparison, durable intent and operation uniqueness across ordinary writes and rotations. The isolated SQLite tables do not establish that last property.

Five tests passed with `cargo test --frozen --features synthetic --test receipt --test journal` in enterprise/records. All-target all-feature Clippy passed with warnings denied. The clean-copy `python3 -B security/records_review.py` run passed including Node, Chromium, Firefox and WebKit. Its `--check` matched local draft SHA-256 `9c596024b9abc121977d7792a0f0c8e96f787667be1b4a24d8ba426637fc8c9f`, superseding BANK-33. The revision is UNVERIFIED. BANK-08 and BANK-11 still require external inputs.

### BANK-33 · SQLite rotation and receipt recovery

All three journal tests passed with `cargo test --frozen --features synthetic --test journal` in enterprise/records. Clippy passed for all targets and features with warnings denied. The synthetic Rust host retained both providers and the trusted source. A separate SQLite process rejected a same-context substitution at commit and a new preparation rejected the divergent row. Exits between statements and just before commit preserved the old bytes without a receipt. After commit with lost acknowledgement, a fresh connection recovered the new revision and key version for the authorized principal. The new provider opened the original data. The old context failed.

`python3 -B security/records_review.py` passed from a clean copy including Node, Chromium, Firefox and WebKit. Its `--check` matched local draft SHA-256 `d34b53830402ede5f215cfdd737450d2e6d7587475a7d4000a23b07810f606e7`, superseding BANK-32. The revision remains UNVERIFIED. This single-record simulation cannot establish bank durability, live revocation or independent audit results. Next, BANK-08 needs an approved provider, sandbox, identity and custody policy. BANK-11 requires external assessment.

### BANK-32 · migration source identity

Reproduced acceptance of an alternate encrypted source sharing the committed context in `cargo test --frozen --features synthetic --test transaction rotation_rejects_an_alternate_source`. Changed the private transaction API to require a session-bound RotationStore. Preparation compares the bounded supplied envelope with the host's independently trusted source before using either provider. The single-use Rotation passes that exact snapshot to the commit callback. Host implementations must compare it and reauthorize atomically. The lower-level prepare_rotation still requires the caller to enforce those guarantees.

Seventeen focused transaction, policy and KMS tests passed. The regression observed zero provider calls for wrong context, malformed envelope, revoked authority and alternate source. The mutex store rejected replacement after preparation even at the same revision. An independent database adapter still requires validation. A fresh `python3 -B security/records_review.py` run passed, including 26 synthetic-enabled tests, standalone restart and all three desktop engines. `--check` matched local draft SHA-256 `28f89fa0bd758eb62f68885d2dec4be23db55c9e01fef1241e7dc332c10712c5`. This supersedes BANK-31 evidence. No commit or independent assessment.

### BANK-30 and BANK-31 · backup reconciliation and committed reads

Ran `cargo test --frozen --features synthetic --test journal --test restart` and the transaction test target from enterprise/records. SQLite backups were rejected for stale revisions, missing historical receipts, divergent encrypted contents with identical revision and receipts, and restoration across deletion. The control showed the alternate branch could independently authenticate. A current intact backup opened correctly. Retirement blocked recreation. The fixture retains an exact trusted image in Rust memory and assumes that authority survives the restore.

Added `read_committed` and used it in the synthetic web host. Mismatched nonces, protected keys, ciphertext and alternate valid candidates failed before provider access. A changed reference after authentication suppressed delivery. Matching independently copied bytes succeeded. Existing `read_current` compares context only. The bank must independently protect the winning encrypted bytes and authorize both checks.

A fresh `python3 -B security/records_review.py` run passed, including 25 synthetic-enabled tests, the separate restart target, Node, Chromium, Firefox and WebKit. `--check` matched local draft SHA-256 `066020a183bf09c4dd6a67646de54c061f900d9664953fe2a1341c02ce3a830f`. This replaces the BANK-29 report. No verified revision or external assessment.

### BANK-29 · stalled web transport

Reproduced a pending write and uncleared borrowed copy after disposal when the transport never settled. Added per-request cancellation and a configurable 30-second default timeout. The local client settles even when the transport ignores cancellation. The bank must stop using borrowed bytes on abort and manage downstream timeouts and copies. Browser suspension or blocked execution can delay the timer. Remote commits remain possible after cancellation.

Passed strict TypeScript and `node --unhandled-rejections=strict enterprise/web/test.mjs` for all four actions, invalid deadlines, late success and rejection, disposal, cleanup and subsequent receipt access. A fresh `python3 -B security/records_review.py` run passed. Node and three desktop browsers withheld the reply to a single tracked write, observed cancellation and cleared temporary bytes, then recovered revision six from the synthetic Rust host. `--check` matched local draft SHA-256 `a70a0b29c266921f3ff193f68c1279d23587db9c63e4860834df01908d06db54`. This supersedes the BANK-28 report. The revision remains unverified.

### BANK-28 · enterprise assessment rehearsal

Prepared the [private brief](security/audit/RECORDS.md) after internal review of custody, revocation, storage recovery and transport boundaries. Ran `python3 -B security/records_review.py` with local browser process access. The first run passed the checks but macOS rejected cleanup of a Firefox Downloads directory. The old report was rejected as stale. Moved browser home outside the disposable stage and deferred report replacement until source cleanup succeeds. Recovered temporary source and build space. Empty protected directories remain under target/tmpk90p_y3x. The second stage was removed successfully.

The fresh copy verified 20 cached npm archives, 956 installed files, six executable links and the pinned Rust inventory. Five inventory tests and seven review regressions passed, including stale, modified, linked and unlisted inputs and cleanup failure. The Rust suite, standalone restart test, TypeScript, Node, Chromium, Firefox and WebKit passed. `python3 -B security/records_review.py --check` matched the local report covering 48 files, SHA-256 `33e51fddff4e9be6898d57d8ecbb230bcf0adaeff5dda54c6b26e8b531aa4fe9`.

UNVERIFIED draft with null revision. No commit, upload, hosted CI run or external assessment. Commit comparison tested with fixtures only. A reviewed revision and separate authorization are required for external handoff. BANK-08 and BANK-11 remain open.

### BANK-27 · native application restart

Passed `cargo test --frozen --features synthetic --test restart --test journal` from enterprise/records. The standalone restart test ran six separate Rust application processes against a shared SQLite fixture. After a lost commit acknowledgement, a new process resolved the receipt and decrypted the record through a pinned pipe client. Revocation and service disconnection failed closed. A new authorized process succeeded after service restoration. Replacing the wrapping key under the same logical ID failed authentication. Each application issued one provider request. The original wrapping key stayed in the parent and was never persisted. Actual provider restoration, authority renewal and real workload authentication remain unverified.

The new synthetic-only test target changed only the manifest hash in the inventory. Reviewed the diff and verified digest `e227c99f406f158c1d62463a39a49198a957b9cdc8c559e41f0759450d9fc543`. Five inventory tests passed. Offline cargo-deny reported success with the unused Unicode-3.0 allowance warning. `sh enterprise/check.sh` passed eight default tests, 23 synthetic-enabled tests plus the standalone restart target, documentation tests, formatting, Clippy, TypeScript, Node and three desktop browsers.

### BANK-26 · SQLite process recovery

Passed `cargo test --frozen --features synthetic --test journal` from enterprise/records with Python 3.15.2 and SQLite 3.54.1. Independent processes exited between the record and receipt writes, after both statements before commit, and after commit before acknowledgement. New connections observed the previous record and no new receipt in both uncommitted cases. The committed receipt was visible to its synthetic principal alone. A duplicate operation with a valid revision rolled back the attempted replacement. Two writers synchronized before their transactions and exactly one committed. Rust authenticated readback against the winning payload and checked historical receipt retention.

Verified the unchanged dependency inventory, formatting, Clippy with warnings denied in both configurations, eight default tests and 23 with synthetic enabled, plus a documentation test per configuration. Only the storage peer restarted. The Rust key provider remained live. No evidence of power-loss safety, real identity validation or bank database behavior. The native test is discovered by the existing enterprise check. Web and portable SDK inputs were unchanged.

### BANK-25 · operation receipts

Passed `cargo test --frozen --test receipt` in enterprise/records, strict TypeScript and `node enterprise/web/test.mjs`. Native lookup rejected operation, tenant, record, purpose and revision mismatches. Missing evidence, denial and outages triggered no additional writes. TypeScript checked correlation, input validation, cleanup, busy sessions, disposal and read-only requests.

`sh enterprise/check.sh` passed inventory, Clippy, eight default and 22 synthetic-enabled Rust tests, a documentation test per configuration, Node and the three desktop engines. Re-ran the expanded bridge with `PLAYWRIGHT_BROWSERS_PATH="$PWD/target/browsers" node enterprise/web/bridge.mjs`. A dropped tracked reply was resolved to revision three after revision four committed. Duplicate IDs conflicted, a losing operation remained indeterminate and cross-record lookup was denied. An untracked lost reply still produced a single submission and revision five. The fixture models one identity with volatile storage. Real journal durability, access control, retention, recovery and provider integration remain bank responsibilities.

### BANK-24 · cross-implementation record binding

Passed `cargo test --frozen --features synthetic --lib` in enterprise/records. Rust and Node/OpenSSL exchanged text, one-byte and 1,048,576-byte binary records. The binary cases use independently encoded asymmetric identifier bytes and high-bit 32-bit and 64-bit context fields. For each direction and size, both wrapped keys authenticated and yielded identical key bytes. The original content opened and substituting the other wrapping failed. Each case used a fresh synthetic wrapping key over a local pipe. These are interoperability tests of the private profile only.

`sh enterprise/check.sh` passed inventory, formatting, Clippy, seven default and 21 synthetic-enabled Rust tests, one documentation test per configuration, TypeScript, Node and the three desktop browser engines. Cargo repeated the macOS SDK discovery warning for the cached transaction test. The browser bridge remains a separate four-byte synthetic fixture. No live provider or external assessment was involved.

### BANK-23 · current-record delivery

On 2026-12-22, `cargo test --frozen --features synthetic --test transaction` in enterprise/records passed four tests. The new read regression rejected stale state before key access, changed revisions, record identities and key generations during unwrap, revoked and unavailable authority, and altered ciphertext. A mutex model verified the permit was released during provider work and held through successful delivery. Actual consistency depends on the bank's permit implementation and downstream response handling.

`sh enterprise/check.sh` passed inventory, formatting, Clippy, seven default and twenty synthetic-enabled Rust tests, a documentation test in both configurations, TypeScript, Node, Chromium, Firefox and WebKit. The synthetic host now releases its initial store borrow before calling the provider. The macOS toolchain emitted an xcrun cache and filesystem event warning during SDK discovery. No test failed. BANK-08 and BANK-11 still require external evidence.

### BANK-22 · revocation while recording a key operation

Reproduced a successful read after the synthetic observer revoked the session during acknowledgement. Before the fix, `cargo test --frozen --test kms revocation_during_observation` in enterprise/records returned Ok instead of Denied. Guarded now checks authorization again after successful observation and before returning a successful provider result. The event describes the provider operation only. The bank must still authorize final plaintext delivery and atomic commit.

Six KMS tests passed after the change. The integrated Pinned, Guarded and Change test preserved the original record when revoked during old-key unwrap, new-key wrap or before commit. An authorized session completed migration and decrypted the new record. Used a single-slot service double per generation and volatile storage. No live credential, database or provider was tested.

`sh enterprise/check.sh` passed with local browser process access. Seven default integration tests and 19 with synthetic enabled passed, plus a documentation test per configuration. Inventory verification, Clippy, TypeScript, Node, Chromium, Firefox and WebKit passed. Browser checks use the separate synthetic bridge.

### BANK-21 · bank-supplied key service client

Added an optional [pinned KMS adapter](enterprise/records/src/kms.rs) with a compiled example composing it with Guarded. Four offline tests passed with `cargo test --frozen --test kms` in enterprise/records. Verified exact binding, tenant and logical key checks before dispatch, resource and length checks on both paths, explicit denial and outage without adapter retries. The single-slot test double exercises the contract only. It cannot establish authenticated wrapping by a service, identity renewal, audit delivery or hardware isolation.

`sh enterprise/check.sh` passed with local browser process access. The inventory digest was unchanged. Five default integration tests and 17 with synthetic enabled passed, plus one documentation test per configuration. Node and three desktop browser engines exercised the existing synthetic bridge separately. BANK-08 remains open for a selected service, custody approval, authenticated client and sandbox tests. For this adapter require the service to confirm the immutable resource on both paths.

### BANK-20 · isolated dependency inventory

`python3 -B security/records_inventory.py` verified 852 installed files against 21 locked crates.io archives. All 21 package identities and checksums also matched the root lockfile. Repeated reports matched SHA-256 `05c025f38c783ef3257bc50301424dd0bab595224c590503bf8ba03d4d35ca15`. Five tests passed with `python3 -B security/test_records_inventory.py`, including a one-byte mutation in a temporary dependency copy. Shared inventory tests for extracted files and missing or modified archives passed. The local offline cargo-deny check passed with a warning for the unused Unicode-3.0 allowance. Cached advisories provide point-in-time evidence only.

`sh enterprise/check.sh` verified the baseline before compilation and passed through Node and all three desktop engines with local browser process access. The workflow now checks the same inventory after fetching dependencies. Hosted execution remains unverified for local changes.

### BANK-19 · native conditional preparation

Passed `cargo test --frozen --features synthetic --test transaction` in enterprise/records and `sh enterprise/check.sh` from the root with browser process access. Thirteen Rust tests passed with synthetic enabled, including the default test. Four incompatible requests produced zero provider and store calls. After two successful preparations against the same snapshot, the second commit failed with Conflict. The Rust host now exercises the shared interface in Node and three desktop browser engines. The host still owns authorization, trusted state and durable atomicity. BANK-08 requires a selected and approved provider sandbox.

### BANK-18 · stale edits across clients

Passed `sh enterprise/check.sh` including strict TypeScript and synthetic Rust bridge runs in Node, Chromium, Firefox and WebKit. Two clients read revision one. After the first replaced it, the second received Conflict for stale, duplicate creation and future preconditions. Readback preserved revision two and its data. A lost acknowledgement on the next write still resulted in a single submission and revision three. Checked full-width decimal values and malformed revisions in Node. This models two clients of one in-memory host.

### BANK-17 · uncertain writes

Passed strict TypeScript, `node enterprise/web/test.mjs` and `sh enterprise/check.sh` with local browser process access. After the Rust example accepted a write, the bridge suppressed its acknowledgement. Node, Chromium, Firefox and WebKit each observed Indeterminate, one submission and the updated record on readback. Node also exercised malformed responses, explicit conflicts and aborts, disposal and temporary buffer cleanup. The host still owns reconciliation, session binding and stale-edit protection.

### BANK-16 · host transactions

Passed `sh enterprise/check.sh` with local browser process access. Twelve synthetic-feature Rust tests passed including the default test. Two threads competed to rotate and replace the same record. Exactly one succeeded and its contents authenticated. Verified denial after preparation, stale identity, abort, revision overflow and lost acknowledgement with one commit attempt. Node and three desktop browser engines used the transactional Rust example. Volatile models cannot establish database durability or cross-process isolation.

### Native records, policy and web evidence

BANK-02, BANK-03, BANK-05, BANK-07, BANK-12, BANK-13 and BANK-15. Ran `sh enterprise/check.sh` with preinstalled dependencies. Xcode and physical devices were unnecessary. Chromium initially failed under macOS process isolation. Re-running with browser process access passed. Rust formatting, default and synthetic Clippy with warnings denied, one default test, ten tests with the synthetic feature (including the default test), Rustdoc, strict TypeScript and Node checks passed. Node/OpenSSL and Rust opened one another's synthetic records with an ephemeral test key over a local pipe. Node, Chromium, Firefox and WebKit exercised the TypeScript session with a local Rust child, two writes, authorized reads, wrong-record denial and disposal. The desktop contexts ran offline. No real bank, credential, service or physical device was involved.

Verified context and ciphertext rejection, size limits, explicit migration, old generation retirement, failed migration preserving the original, in-flight policy revocation and an unavailable observer. Authorization after a provider call cannot replace a host transaction or revoke plaintext already released. See [integration notes](enterprise/README.md).

BANK-06 and BANK-14. Internal review reproduced a retained write copy after the transport shadowed byteLength. Fixed by capturing typed-array intrinsics and tested byteLength and fill overrides. Gated the process-local provider behind the synthetic feature. Never reuse provider state across snapshots or forks. No external assessment.

BANK-04, BANK-09 and BANK-10. Reviewed [provider boundaries](research/bank-providers.md), [record and stream formats](research/bank-formats.md) and [separate PQ integration decisions](research/bank-pq.md). BANK-08 needs an approved provider, sandbox, identity and custody policy. BANK-11 needs an authorized external assessment. Record serialization, file streaming and signatures require separate profile decisions. No claim of a regulated deployment.

All 21 external crate identities and checksums are present in the existing root lock. Local `target/security-tools/bin/cargo-deny --manifest-path enterprise/records/Cargo.toml --config deny.toml --locked --offline check` passed using cached advisories with an unused Unicode license allowance warning. npm verification matched 19 installed packages. The [enterprise workflow](.github/workflows/enterprise.yml) parsed as YAML. Hosted execution awaits an authorized push. Verified the pinned RC3 archive and eight members against 45daaaa using reproduce_sdk.py --verify-only. The portable audit draft is now `4a68a4cdd4812d697163f5377773e44086ab6d66b9bf60583bfc40044050f2e5` with a null revision. Its scope excludes the enterprise module.

## QA-22 · desktop diagnostic report interoperability

Passed `PLAYWRIGHT_BROWSERS_PATH="$PWD/target/browsers" npm_config_offline=true npm run test:diagnostic` on Chromium, Firefox and WebKit. Each engine covered seven scenarios and seven same-page retries. The Python CLI accepted 15 successful downloads and rejected 27 negative downloads for the expected reason across all three engines. No SDK fetch or worker started after the injected entropy failure. A nonresponding worker failed its check. Both scenarios recovered on retry. Only desktop test results are included. Physical runs remain deferred.

All ten `python3 -B scripts/test_diagnostic.py` tests passed. Read-only staging matched the unchanged RC3 ZIP digest. The local draft from `python3 -B scripts/audit_inventory.py` is `99e7b07fa00b0cea3923e4bf92519a927235a2c7227f16362ea12fbea1f9eb37` with an unverified revision.

## REL-22 · local candidate replay

Passed [the replay](docs/reproducibility.md#replay-a-prepared-local-candidate) with `python3 -B scripts/replay.py` after allowing loopback for the installed package tests. The first run stopped on the blocked local listener. The second verified 19 installed npm packages, 950 files, six executable links, 80 cached ACVP cases, the archive, attribution, SBOMs, crypto inventory and diagnostic ZIP. Isolated core, all-feature workspace, installed Vite consumers, Node workers, lifecycle, native peer exchanges, Chromium, Firefox, WebKit and all 15 desktop diagnostic scenarios passed. The pinned archive and five evidence digests matched before and after the replay. Cargo and npm used offline resolution. No network isolation or physical device result inferred.

All 63 tests in `python3 -B -m unittest discover -s scripts` passed. The workflow adds replay unit tests and a read-only diagnostic check. Hosted execution remains pending a future authorized revision. The local draft from `python3 -B scripts/audit_inventory.py` has SHA-256 `476a84f4fbd091be510b572e2fd0e5caa297d152a6485de8c66b4d066f85160f` with an unverified revision. The archived 45daaaa inventory remains unchanged.

## VAULT-07 · unsigned checks and single-scene configuration

Physical device runs are deferred at the owner's request. The previous generated Info.plist advertised multiple simultaneous scenes despite view-local request ownership. The new final bundle check rejected the old build. Set an explicit single-scene manifest, included it in worksheet fingerprints and regenerated the project. Run `sh pilots/ios/check.sh` for the whole local gate. The host lifecycle and 86 mutation cases, four worksheet tests and both unsigned Xcode builds passed. Final property lists matched their respective device and simulator platforms, iPhone-only family, iOS 17 minimum, purpose and single scene. Xcode noted missing runtime versions for generic placeholders. No physical device or simulator was launched. No claim of biometric success.

## QA-21 · SDK frame boundaries

Passed `CARGO_NET_OFFLINE=true npm run test:kem` and `PLAYWRIGHT_BROWSERS_PATH="$PWD/target/browsers" CARGO_NET_OFFLINE=true npm_config_offline=true npm run test:browsers` on Node 24.22.0, Chromium 161.0.8219.4, Firefox 162.0.1 and WebKit 27.2 including two module workers per browser. The scoped checks rejected all 1,184 public key and 1,088 ciphertext prefixes plus four malformed views per input without entering the callback. Verified subsequent agreement with nonzero offsets and unchanged framing bytes. The manual public key sweep rejected every prefix before requesting entropy. The 80 WASM vectors and native interoperability passed. Node marked Web Crypto ML-KEM experimental. Tests changed locally after CI-07. The SDK package remains unchanged.

## VAULT-06 · local physical test worksheet

The current commit excludes the untracked pilot. The [worksheet](pilots/ios/README.md#private-worksheet) fingerprints five selected files so a tester can compare local inputs after a physical run. Generate a fresh sheet after configuring signing. The unsigned dry run matched the local files with all 16 rows untested. No physical evidence collected. Four tests passed with `python3 -B pilots/ios/test_worksheet.py` covering separate private reports, preservation of notes, input drift, extra sources and links. The comparison does not authenticate a device, report or binary. VAULT-04 remains open.

## VAULT-05 · background transitions and Swift cancellation

The app now suppresses an outstanding result when backgrounded even if the request has already committed. The UI keeps its single slot until completion. A cancelled Swift task invalidates its pending authorization. Submitted mutations remain irreversible at this boundary.

Passed `sh pilots/ios/test.sh` with nine combinations of enrollment, verification and revocation against explicit cancellation, Swift task cancellation and deadline expiry. The fake store returned late and preserved its original state. Presentation tests covered committed success before backgrounding, a blocked second request, a stale duplicate completion and subsequent fresh success. Both unsigned [Xcode builds](pilots/ios/README.md#local-checks) passed again. The installed simctl help lists no biometric matching command. No physical or simulated biometric authorization is inferred. The earlier startup capture predates this change.

## VAULT-04 · private FacePilot

Owner approved the [isolated native iPhone pilot](pilots/ios/README.md) with synthetic data and no automatic recovery. No SDK changes. Xcode 27.3 built unsigned Debug targets for iPhone and simulator with Swift 6 warnings treated as errors. Both built plists declare iPhone only, iOS 17 minimum and a Face ID purpose. App Intents metadata extraction was skipped. The iOS 27.1 runtime did not support the requested simulated iPhone 15 Pro. The first custom simulator directory failed to boot. A fresh short temporary path worked for iPhone 16 Pro on iOS 27.0. Installed, launched, inspected the Spanish initial screen and shut down the simulator. No physical authentication or device support inferred.

Run `sh pilots/ios/test.sh` for the fake store checks. Verified enrollment, duplicates, denied and unavailable results, synthetic missing item after invalidation, storage failure, all 86 single-byte mutations, cancellation and expiry with late reads, duplicate requests, revocation and explicit creation of an independent record. Real ACL behavior, re-enrollment, lockout, prompt reuse, device loss, timeout and restart after revocation need separate physical evidence. Follow the dedicated-device restrictions in the pilot guide. No permission to change personal device settings or sign on behalf of the owner.

## CI-07 · current main

All six [hosted jobs](https://github.com/davidigza/quantumShield/actions/runs/50645652818) succeeded for 45daaaa. Confirmed web steps for schema 3 inventory, attribution and cryptographic inventory. See [revision evidence](security/audit/TEST_EVIDENCE.md#rc3-verification). The commit subject mentions RC4 while the pinned package remains RC3. No new release or version change inferred.


## QA-20 · test driver cleanup

The shared KEM checks now clear manually owned secret views after agreement, repeat encapsulation, implicit rejection and valid vector checks. Native exchange cleanup starts as soon as the peer returns its outbound secret. Node and browser peer keys are released on exchange failure. Node regression cases checked a forced agreement mismatch, a peer open failure, a wrong secret length and a rejected send. They verified zeroed returned views, the assembled frame on send failure and key disposal on comparison failure. This evidence covers accessible test buffers only. Pipe, runtime and browser automation copies remain outside its scope.

Passed `npm run test:kem` and the QA-19 browser command with the same engines and workers. The 80 WASM vectors, native exchange, OpenSSL and experimental Node Web Crypto checks passed. The local draft from `python3 -B scripts/audit_inventory.py` now has SHA-256 `2b7b542aedfd55001c9e24d1bcc65913ac39cc0cb05dd577a8c243ce3f3061cf` with an unverified revision. No SDK bytes changed.

## QA-19 · shared key lifecycle

`PLAYWRIGHT_BROWSERS_PATH="$PWD/target/browsers" CARGO_NET_OFFLINE=true npm_config_offline=true npm run test:browsers` passed after allowing the test server to bind to loopback. Node 24.22.0 and each page and two module workers in Chromium 161.0.8219.4, Firefox 162.0.1 and WebKit 27.2 ran 192 schedules each. Three simultaneous callbacks borrowed secrets from one key. All six completion orders, four disposal positions and eight success/rejection combinations preserved pending views, cleared settled views and rejected new work after disposal. This covers JS view contents under controlled scheduling. Physical memory erasure and device behavior remain outside the test.

The same run passed 80 ACVP cases, native and independent peer exchanges and browser memory checks. Node marked the Web Crypto ML-KEM API experimental. The new test changes the local schema 3 draft from REL-21. Running `python3 -B scripts/audit_inventory.py` produced `b698a1b0ea62b158f428817602214435502e46001ec6ce4c8129b8003c8aec1a` with an unverified revision. The SDK and hosted evidence are unchanged.

## REL-21 · local RC3 attribution verification

The [RC3 input comparison](security/audit/TEST_EVIDENCE.md#rc3-attribution-coverage) covered 30 external crates and 63 notice files. The schema 3 draft from `python3 -B scripts/audit_inventory.py` has SHA-256 `9f60ab282fa5345592932e3e90709c4e5e3c2cc569f4a3e0ac31f75e1d8d94a0` and an unverified revision. The archived schema 2 inventory for 0fb7c71 remains unchanged. Repeat the new checks on the next authorized immutable revision before handoff.

Passed `python3 -B -m unittest discover -s security` (30 tests) and `python3 -B -m unittest discover -s scripts` (58 tests), including missing, altered and concurrently changed attribution evidence and preservation of prior output on failure.

## Architecture investigations

VAULT-01. The [local vault threat model](docs/vault-threat-model.md) incorporates the internal boundary review. Checked local links and coverage of the KEK and DEK lifecycle, authorization, plaintext exposure, compromised hosts, device loss, enrollment changes, rollback and cancellation. The six scenario groups are proposed acceptance cases. No adapter or physical validation is implied.

CBOM-01. The [local inventory](security/README.md#local-cryptographic-inventory) separated SDK, QS01 and ACVP exports and provider roles. Generation and read-only comparison matched SHA-256 `42c2f0e716135bcee043b2bf443d63f68b163982b41197b78350df51b09d4d6b`. The 29 security and 57 script tests passed, including stale data and scope rejection. CI YAML parsed locally. The updated draft review inventory SHA-256 is `9b2b14c486075d697ddad4f773df2a4d680af310850e962fa9a0363b97da5008`. These local changes are uncommitted. No hosted result applies.

STD-04. [Hybrid profile review](research/hybrid-profiles.md) completed. Verified the distinct AES-256 profile identifiers in draft 08, OpenMLS traits and MLS++ source snapshots. Defer adoption pending a compatible, pinned peer pair and a service model decision. No hybrid exchange was tested.

VAULT-02. The [platform review](docs/vault-platforms.md) maps native Apple and Android authorization and key exposure separately from WebAuthn. Reviewed the platform matrix, primary links and dedicated test requirements. No physical vault run or capability claim. Require explicit provider capability checks before enrollment.

VAULT-03. Extracted the [vault contract](docs/vault-api.md) snippets into temporary files. Rust 2024 metadata compilation with warnings denied and TypeScript strict ES2022 checking passed. Compared all six method names and 13 failure codes across both drafts. Local documentation links resolved. This checks the contract shapes only. VAULT-04 requires an approved platform, storage and recovery policy, scope and dedicated device tests.

STD-05. [Artifact signing assessment](research/artifact-signing.md) recommends deferral pending a trusted signing identity, revocation policy and two interoperable verification stacks. The RFC Editor JSON data confirmed RFC 9881 errata 8699 and 8700 and RFC 9882 erratum 9170 held for document update. No signature or trust policy was introduced.

## Objective checkpoint

OPS-05 added eight [architecture proposals](BACKLOG.md#architecture-proposals) outside the nine existing release items. Six proposals are now documented or implemented. VAULT-04 awaits an approved pilot and QA-18 depends on API-02. All existing queue rows and prerequisites were preserved. All six work queue tests passed and the planner validated six specialist profiles.

OPS-04 mapped the nine release items to the [RC3 objective](ROADMAP.md#current-objective-for-010-rc3).

## RC3 verification

CI-04 completed. Main and the [successful push run](https://github.com/davidigza/quantumShield/actions/runs/50641848317) both identify `0fb7c7116d7fa60e5c8d0d863b5caa637df08584`. Verified all six job conclusions and the individual web comparison, revision, CLI, inventory and browser steps. The reviewed workflow pins the complete RC3 archive. Later local changes require separate checks.

Replayed `scripts/reproduce_sdk.py --verify-only` with the exact revision and digest, then `scripts/audit_inventory.py --revision 0fb7c7116d7fa60e5c8d0d863b5caa637df08584` on the isolated Git archive using local build evidence and artifacts. The 83-file inventory hash is `df8742e0bcf0afc55f456745fcfd20fcd700463f87afb6c2b457f28f4e7b4088`. The [evidence table](security/audit/TEST_EVIDENCE.md#rc3-verification) distinguishes this saved copy from the current local draft. The diagnostic ZIP and attribution report reproduced exactly.

REL-20 completed locally on main based on fb2096e. See [artifact digests and limits](security/audit/TEST_EVIDENCE.md#rc3-verification). The previous RC2 archive and diagnostic ZIP retained their hashes. Prior local review files, SDK outputs and diagnostic tree are under target/rc2-preserved. The current mobile tree is target/diagnostic. No release or external audit handoff has been performed.

* `npm run candidate` and `python3 -B scripts/test_name_trial.py` passed. The CLI comparison is now a required web job step. Run with the reviewed CLI on PATH. The hosted RC3 workflow subsequently passed.
* `python3 -B -m unittest discover -s scripts` passed 57 tests, security passed 25 and benchmarks passed 5. Rust formatting, tests, native and WASM Clippy and all-feature rustdoc passed. The [browser checks](README.md#local-verification) and installed package tests passed on the local host.
* The [serial measurement report](benchmarks/rc3.md) in target/rc3-performance.json had SHA-256 `3d46ee19d1a16891bc4fb284d93b9f3c1c4711d648b6b114ad4e53d53862edf6`. Use the revision-specific inventory for RC3. Physical Android and iPhone runs remain outstanding.

## Release investigation · 2026-12-20

* REL-19. Two regressions reproduced before the fix. Staging accepted different RC2 bytes in an empty distribution directory and invoked the report writer before rejecting a conflicting archive. After the fix, an isolated npm pack of the actual name-section trial was rejected with digest `abd62db2c9ffde96461ed352dc442027e08a13d7cf8967d89e1a759fd41112fe` and left the directory empty. On macOS ARM64, `python3 -B scripts/candidate.py` reproduced all eight original members twice and preserved the RC2 digest. All 54 tests passed with `python3 -B -m unittest discover -s scripts`. These local changes to the verifier are outside the fb2096e review inventory. Refresh that inventory against the next authorized revision.
* CI-06 completed at `fb2096eb6cc71825ad5292c8f785b3bdcf5f5d70`. [GitHub Actions](https://github.com/davidigza/quantumShield/actions/runs/50608356161) passed all four native jobs and dependencies. The web job rejected the original RC2 and then passed the [isolated trial](security/audit/TEST_EVIDENCE.md#isolated-name-section-trial). Linux and macOS each reproduced the complete experimental archive twice. The packaged WASM differed only in its name section. The cause of the symbol differences inside the compiler toolchain remains open.
* Local checks passed with `python3 -B scripts/test_name_trial.py` and `python3 -B -m unittest discover -s scripts` (48 tests). Running `python3 -B scripts/audit_inventory.py --revision fb2096eb6cc71825ad5292c8f785b3bdcf5f5d70` verified the selected RC2 inputs and produced inventory SHA-256 `90f69a9f668f3e0b56dc736bbfc07efd2777276ba373527afdecd2bf7fa1b7ff`. CI-04 remains blocked pending owner selection of the next version and passing hosted checks on that exact candidate. Keep the original RC2 pin.
* CI-04. The [5d5c0f0 web job](https://github.com/davidigza/quantumShield/actions/runs/50599324596/job/156130436524) reported `pre-bindgen code+custom+other / code+custom+other, WASM groups: custom`. The four native jobs and dependency job passed. The packaged code, data and remaining standard groups matched. The specific custom section is unknown. The archive comparison failed.
* CI-04 local experiment. In an isolated build with the reviewed macOS CLI, omitting the name section produced 53,994 bytes. Its digest matched the full RC2 module with only that section omitted. JS and declaration files matched. The trial passed `npm run test:package -- --browser`, `npm run test:kem`, `npm run test:lifecycle` and `npm run test:browsers` with Node and three desktop engines. The ACVP harness was separate and unchanged. The trial is excluded from distribution. All 48 script tests passed and the reviewed RC2 archive still matched selected inputs at 5d5c0f0. Next, run the [name-section comparison](docs/reproducibility.md#name-section-comparison) on Linux with the full archive check intact.
* CI-04. The [43da487 run](https://github.com/davidigza/quantumShield/actions/runs/50598487077) passed dependencies and all four native jobs. Only the WASM member differed in the web digest comparison. On macOS ARM64, isolated builds using both CARGO_BUILD_JOBS and RAYON_NUM_THREADS set to 1 and then 4 matched before and after wasm-bindgen. The default and relocated Cargo homes produced different intermediate custom sections but identical code, data and remaining standard groups. Both packaged modules matched RC2. The Linux cause remains unknown.
* CI-04 local follow-up. All 46 tests passed with `python3 -B -m unittest discover -s scripts`. Fresh `scripts/reproduce_sdk.py` builds with the reviewed RC2 digest and revision 43da4870d034d7b508f9f4db8bdbfd7050819010 verified the selected inputs and package. Appending a synthetic custom section to a temporary copy of the packaged WASM produced `pre-bindgen match / custom, WASM groups: custom` and failed the archive check. Run the [section comparison](docs/reproducibility.md) on the hosted runner after authorization. The current diagnostic changes are local.
* REL-18. The [private inventory](security/audit/README.md#private-digest-inventory) now checks and records both component lists. The schema 2 draft SHA-256 is `5e9c599bd57e202ef431d23b81b7d315d80e3f53b32e0bc17949ba138ab79f24`. The 32-component WASM list matched the packaged module and the 66-component development list matched package-lock.json. Local checks passed with `python3 -B -m unittest discover -s scripts` (41), `python3 -B security/test_sbom.py` (4) and `python3 -B scripts/audit_inventory.py`. Tests covered missing lists, omitted components and preservation of the prior report after a failed check. Workflow YAML parsed locally. Hosted verification and independent review remain pending. The revision is unverified.
* CI-04. The authorized RC2 push reached main at `9ac1045bb6e625babc1ff08c2dea26b90af1eea4`. Before subsequent diagnostic edits, `python3 -B scripts/audit_inventory.py --revision 9ac1045bb6e625babc1ff08c2dea26b90af1eea4` produced local inventory SHA-256 `66a497b55426d0dfd4b0b6e873767fe630f90f5f81c94e90e8eb12e6eb0639f3`. The [hosted run](https://github.com/davidigza/quantumShield/actions/runs/50597510419) passed dependencies, Windows, macOS and Linux x64 and ARM64. The Ubuntu web job passed two fresh builds against the staged package, then failed the reviewed SHA-256 step. The logs endpoint returned HTTP 403. The public annotation only showed exit code 1. No file-level cause is established. Keep promotion blocked.
* CI-04 diagnostic follow-up. All 43 tests passed with `python3 -B -m unittest discover -s scripts`. The local RC2 archive and selected build inputs still matched the pin and 9ac1045. The verifier retains the exact digest requirement and adds an error annotation for differing members, TAR or gzip. Require a fresh hosted run on the diagnostic revision to identify the failing layer.
* CI-04. Selected RC1 inputs match 408b07b59d440f287a45fe739c2e783fde12d087. The [hosted web comparison](https://github.com/davidigza/quantumShield/actions/runs/50497465375/job/155813192574) failed. Dependencies and four native jobs passed. GitHub restricted access to detailed logs. The archived RC1 WASM contains an absolute Cargo registry path under the build user's home. This is a confirmed portability and privacy defect. The exact hosted failure remains unconfirmed.
* REL-15. The [upstream release checks](docs/reproducibility.md#reviewed-binding-generator) matched both archives, their checksum files and the macOS executable observed in two local builds. Reproduction with an empty wasm-pack cache and the verified CLI staged on PATH matched RC1. All four release checker tests passed. Linux execution remains unverified locally.

* REL-16. Private SDK RC2 (33,392 bytes) passed two clean builds each in the normal and alternate Cargo home. The latter used an offline copy of the registry cache and index and freshly unpacked sources in a path containing a space. The module now uses a stable /cargo/registry/src prefix. The archive digest is pinned in CI. The two path regression tests passed. RC1 and its original build manifest were preserved locally.

* QA-13. [RC2 evidence](security/audit/TEST_EVIDENCE.md#rc2--2026-12-20) records local native, WASM, package, browser, diagnostic and dependency gates. The 80-case interoperability suite and 15 browser scenarios passed. The original iPhone JSON failed the RC2 verification as expected. Keep target/rc1-408b07b private. New device results and hosted checks are required.

* REL-17. Automated the alternate Cargo home comparison and atomic manifest publication. The full [reproduction command](docs/reproducibility.md) with the RC2 digest matched both builds including the relocated registry. All 13 reproduction tests passed, including altered archive rejection, selective cache copying and preservation of the prior manifest on comparison failure.

* QA-14. npm run test:lifecycle and npm run test:browsers passed with RC2 on Node 24.22.0, Chromium 161.0.8219.4, Firefox 162.0.1 and WebKit 27.2. In fresh browser pages and Node the WASM linear allocation remained at 1,179,648 bytes across 2,048 sequential exchanges after 128 warmups and 1,245,184 across 128 batches of 12 after eight warmup batches. The mixed scopes checked key disposal and both 32-byte views on success, synchronous throw and asynchronous rejection. Only aggregate lengths left the measurement page. No JS heap or physical erasure claim.

* QA-15. npm run test:package -- --browser --candidate-dir=dist matched the RC2 package and passed strict TypeScript, Node worker exchange and Vite under /consumer/ with ES module workers on Chromium, Firefox and WebKit. The page verified the installed WASM digest and URL observed inside the worker, agreement, the cleared worker secret and disposal of the page key.

* STD-03. [libcrux 0.0.13 source review](research/libcrux-evidence.md) recorded archive and source identity, target selection, ownership, verification scope and attribution gaps. Retain ADR 1. No new dependency or local libcrux build.

* QA-16. npm run test:kem and npm run test:browsers passed on Node 24.22.0 with OpenSSL 3.5.8. Native Rust, Node WASM and each of the three browser SDK clients exchanged in both directions with the experimental Node Web Crypto API using raw-public and a nonextractable private key. This is additional API coverage on the Node host. It does not add another independently implemented provider or require browser-native ML-KEM.

* QA-17. npm run test:kem and npm run test:browsers exercised the original key disposer and secret views after property replacement. Synthetic thenable resolution, rejection, a throwing then getter and manual early disposal passed in Node, each page and two module workers per browser engine. The caller-owned replacement arrays remained unchanged.

* PERF-03. [RC2 serial measurements](benchmarks/rc2.md) passed artifact comparison before, between and after the local series on macOS ARM64. Five process runs per runtime and 40 pages per engine passed agreement. The local report target/rc2-performance.json has SHA-256 `0b6e296c617d4ec73d4ef84f4b85640355cc49fe22f5fef0817010706b2f62fd`. Five benchmark tests passed. Browser batch averages are distinct from per-call timings. No device performance claims.

* AUDIT-05. [Private inventory](security/audit/README.md#private-digest-inventory) covered 82 allowlisted source and reference files and eight package members. Two runs produced the same draft digest (74f94cfc1239f6853e0b5562bf5560b2b806520b677248ffbacd5613e46577f3). A check against 408b07b correctly failed and preserved the unverified draft. All 39 script tests passed. The updated workflow parsed locally. Hosted validation, independent review and any authorization for external transfer remain pending.

* WEB-06. All three desktop engines reproduced a false success when the archive identity changed on retry without a new WASM digest. The page now checks all three identity fields before reusing a module. npm run test:diagnostic passed all 15 scenarios and five additional repeat attempts per engine. Downloads matched each result. The revised [mobile ZIP](security/audit/TEST_EVIDENCE.md) has digest 925cc1b7d2f137cabd17dc22887c58ab8361703c7789290549b41498f17b5220. The draft audit inventory was regenerated (084910ad609b3126014a22e2f602e77b54e4b2d81045f779b138f9de1499d23f). SDK bytes were unchanged.

## Private SDK 0.1.0-rc.1 · historical local evaluation

* REL-08. npm run candidate produced dist/quantumshield-sdk-0.1.0-rc.1.tgz (33,410 bytes). Two fresh builds matched all eight members and the archive. [Verification results and hashes](security/audit/TEST_EVIDENCE.md) refer to the uncommitted candidate. The earlier hosted run covers only its base revision. Repeat CI for the exact snapshot before release.
* WEB-02 and QA-09. [iPhone diagnostic](docs/iphone.md) staged from the verified archive. Three report validator tests passed. A first WebKit test failed to read a blob via fetch. The final test exercises the actual download. All nine browser scenarios passed, including unavailable WASM and wrong digest.
* DEVICE-01. The owner reported Safari on a physical iPhone 15 Pro running iOS 27.2.1. All nine checks passed. The [report verification](security/audit/TEST_EVIDENCE.md#physical-iphone) matched RC1. The Safari version remains unconfirmed.
* AUDIT-02. [Internal review materials](security/audit/README.md) include a proposed scope, evidence, an unsent request and remediation procedure. No independent audit, distribution, signature or external handoff has occurred.
* PLAN-01. The owner confirmed the [manual QS01 exchange and wrong-key rejection](security/audit/TEST_EVIDENCE.md#experimental-qs01-manual-exchange). The [remaining plan](ROADMAP.md#current-objective-for-010-rc3) separates KEM release checks from messaging. All six queue tests passed with python3 -B -m unittest discover -s scripts -p test_work_queue.py.
* REL-09. [Component review](security/audit/RC1_COMPONENTS.md) completed. The archive matches both recorded builds. Five inventory tests, three component list tests, cached cargo-deny and OSV screens passed. Third-party notices and provenance remain release gates.
* WEB-03. [Physical Android procedure](docs/android.md) prepared. Five diagnostic tests passed including malformed and failed downloads. DEVICE-02 needs a real Android report.
* STD-02 and API-01. The [protocol comparison](docs/messaging-options.md) and [host contract draft](docs/messaging-api.md) leave service model, identity policy and provider selection open. Rust signature sketches compiled with temporary types for native and WASM. TypeScript declarations passed strict checking. Neither check implements messaging.
* CI-05. Eight reproduction tests passed. The first sandbox build could not access the wasm-pack cache. With cache access, two fresh builds matched the reviewed archive digest and all eight members. The verifier rejected an all-zero digest and revision 7b5b689. The updated web workflow requires GITHUB_SHA and the recorded digest. Hosted execution remains pending.
* REL-12. Five review bundle tests passed. The [private attribution bundle](security/audit/RC1_COMPONENTS.md) reproduced with 30 external inputs and 63 texts. Distribution review is open.
* QA-10. Five diagnostic tests passed including duplicate fields in nested and root objects and the 8192-byte boundary. The original iPhone report still matches RC1.
* REL-13. Added private package metadata checks before candidate packing and reproduction, including both bundled dependency names and scripts. All 20 script and 22 security tests passed. python3 -B scripts/candidate.py rebuilt twice with the original archive digest. npm run test:package passed.
* WEB-04. The default browser cache lacked matching binaries. With PLAYWRIGHT_BROWSERS_PATH set per README, npm run test:package -- --browser passed on Chromium 161.0.8219.4, Firefox 162.0.1 and WebKit 27.2. The Vite consumer checked agreement and WASM delivery under /consumer/.
* QA-11. npm run test:package -- --browser --candidate-dir=dist compared the consumer tarball with RC1 before installation and matched all eight installed files. Node, strict TypeScript, Vite and three browser engines passed. A temporary archive with one extra byte failed before installation. CI uses target/candidate for this comparison.
* WEB-05. Two invocations of python3 -B scripts/diagnostic.py with the RC1 archive produced the same 116,526-byte [mobile ZIP](docs/reproducibility.md#mobile-diagnostic-zip) with SHA-256 `4b777ef59529f1f945ab7d64013f914fe094c6d9e14792f4808586a02b5629b4`. All nine members matched the staged tree. Nine diagnostic tests passed including independent builds with reversed asset order, conflicting files, stale trees and symlinks.
* QA-12. npm run test:diagnostic passed all 15 scenarios on Chromium, Firefox and WebKit using the project browser cache. Successful root and versioned subpath runs, missing WASM, wrong digest and missing worker cases matched expected on-screen and downloaded JSON. This uses synthetic origins on desktop.
* SEC-05. python3 -B security/verify_npm.py matched 19 installed packages, 950 files and six executable links against locked archives and package declarations. The other 47 optional packages were absent. All 24 security tests passed, including version and executable drift and invalid path cases. No Linux installation was checked here.

* REL-14. Two fresh SDK reproductions selected [the same binding generator](security/audit/RC1_COMPONENTS.md) and matched all eight RC1 files and the pinned archive. All 26 script tests and 24 security tests passed. The diagnostic ZIP and private review bundle reproduced unchanged.

## Experimental gate · local and hosted evidence

REL-06 reviewed the local worktree on macOS ARM64. Release remains blocked. Tests use synthetic data.

| Criterion | Current evidence | Outstanding |
| --- | --- | --- |
| Rust and WASM | Formatting, native and WASM Clippy with warnings denied, isolated core and workspace builds, default and all-feature native tests, rustdoc with warnings denied passed. Five core unit tests, seven with the demo, two provider boundary tests and one ACVP suite. | Targets outside the four native jobs remain unverified. |
| Integration | 80 pinned samples, direct native and WASM exchanges with OpenSSL, browser and Node workers, malformed input, reported entropy failures and lifecycle checks passed. | Independent review of the public interface and implementation, real devices before any mobile claims |
| Package and measurements | Clean package install, strict TypeScript, Vite under a subpath in Chromium, archived candidate compared with two local rebuilds. Native, Node and offline browser baselines available. | Build provenance and signed artifacts |
| Dependencies | 38 Python tests passed locally. Offline cargo-deny passed with two duplicate warnings. Local OSV snapshot matched no locked versions. Component lists and notice inputs generated. | Fresh advisory review at release, third-party notices and validation tool provenance |
| Automation | Six project profiles, task selection and blocker reporting verified. Workflow YAML parsed locally and shell steps checked with bash -n. | All six hosted jobs passed for 7b5b689. Recheck the final candidate before release. |

The KEM has no product encryption protocol. Any change to that scope needs a separate reviewed decision. Production remains outside the experimental gate and requires external assessment and remediation.

## Hosted verification · 2026-12-19

CI-01. [Portable checks run 50490037999](https://github.com/davidigza/quantumShield/actions/runs/50490037999) was triggered by an existing push to main at 7b5b689e0550dfde9b9b0503218038855b1ff35a. Read-only inspection of attempt 1 matched the revision, job names, runner labels and expected step names against checks.yml at that revision. GitHub reported overall success at 12:59:54 UTC. All 78 configured step executions succeeded, with ten on each native runner, eleven in dependencies and twenty-seven in web. No skipped steps were accepted. The two non-native jobs ran on Ubuntu 24.04. These results cover the named revision only. They do not establish cross-host byte identity, external audit or supported-platform guarantees.

| Job | Evidence |
| --- | --- |
| [Ubuntu 24.04](https://github.com/davidigza/quantumShield/actions/runs/50490037999/job/155790461097) | Passed |
| [Ubuntu 24.04 ARM](https://github.com/davidigza/quantumShield/actions/runs/50490037999/job/155790461141) | Passed |
| [Windows 2025](https://github.com/davidigza/quantumShield/actions/runs/50490037999/job/155790461101) | Passed |
| [macOS 15](https://github.com/davidigza/quantumShield/actions/runs/50490037999/job/155790461107) | Passed |
| [Dependencies](https://github.com/davidigza/quantumShield/actions/runs/50490037999/job/155790460892) | Passed |
| [Web](https://github.com/davidigza/quantumShield/actions/runs/50490037999/job/155790461039) | Passed |

## Autonomous work · 2026-12-19

On main at 6bf7ba5 the coordinator preserved the existing experimental.2 changes. This session activated a persistent objective without a numeric token cap. Runtime state belongs to the thread. No account balance is available to the agent. No commit, push, scheduled billing or permission change.

* OPS-01. Codex CLI 0.177.4 rendered all six project agent names before the instructions referenced them. The work queue validates profiles, dependencies, priority order and completion gates. Four queue tests passed. The coordinator delegated separate review, QA, SDK consumer and native work and verified the results.
* SEC-01 and CORE-01. Internal review traced the entropy and cleanup path and identified a native coverage gap. New private helpers simulate partial failures for 64-byte generation and 32-byte encapsulation requests. The public entry points still use getrandom. Seven unit tests with the demo plus the ACVP suite passed. Rebuilt SDK WASM SHA-256 remained unchanged.
* QA-01 and WEB-01. Node, Chromium, Firefox and WebKit passed the exception and same-instance recovery test in the SDK suite, including browser workers. The installed tarball ran in Chromium via Vite under /consumer/ with the expected MIME type and byte-identical WASM. The Chrome demo and the 2,048-cycle memory test passed again. Hosted CI was unverified at that point.

* SEC-02. Internal review checked private fill functions. A 64-byte seed goes by value into the provider. Its retained d and z and private PKE key have provider cleanup. The 32-byte encapsulation input is borrowed. Partial input buffers use Zeroizing. The Web Crypto view points into WASM and returned JS secrets use separate arrays. Temporary compiler copies, transferred buffers, extra copies, stalled callbacks and forced termination remain outside cleanup guarantees.
* QA-02. Both page-to-worker and worker-to-page transfers were verified with two concurrent workers in Chromium, Firefox and WebKit. Only public keys and encapsulations were transferred by buffer ownership. Test-only digests compared agreement without moving private handles or raw secrets.
* STD-01. [Integration review](research/kem-guidance.md) maps NIST guidance and potential updates to the existing API. Explicitly document key use and identity, confirmation and protocol choices before a product envelope.
* REL-01 and REL-02. The local inventory identified 24 normal wasm32 graph components, 8 build additions, 14 additional demo components and 10 others. It checked the Cargo registry archive hashes. Two clean builds in different work directories produced the same seven package members and identical tarballs matching the recorded experimental.2 hash. The two builds share the host toolchain and dependency caches.
* PERF-01. The initial server-based benchmark was rejected at the automatic approval usage limit. The replacement uses offline contexts and data URLs without a listener. macOS blocked the Chromium Mach port in the sandbox. Automatic review approved the offline run outside it. Firefox rejected intercepted navigation, so the final run avoided navigation entirely. [Offline browser measurements](benchmarks/README.md#offline-browser-series) passed all 120 page agreement checks. Verified target/browser-offline.json against the SDK WASM hash, checked quantile ordering and positive steady-state batches. Coarse clocks limit subphase measurements.

The worktree was subsequently observed at 0835684 tracking origin/main. The local .codex/config.toml changes and .codex/instruccions/promtps belong to the owner and are left unchanged.

* REL-03. Compared the existing experimental.2 tgz with two fresh builds plus the local dist files. All seven files matched. Five regression cases passed, including altered metadata, stale source and duplicate members. See [reproduction commands](docs/reproducibility.md).
* REL-04. Extracted 63 apparent license, copyright and notice files for 30 registry packages into target/wasm-attributions.json. Three local inventory tests passed. A third-party notice review remains open.
* QA-03. Node 24.22.0 loaded the actual installed package in two worker_threads, exchanged public inputs via a MessageChannel, compared agreement digests, checked observable disposal and exited normally. npm run test:package also passed strict type checking and Vite asset comparison.
* CI-02. Parsed checks.yml with Ruby YAML, extracted the web comparison step, checked it with bash -n and ran the exact block with the cached wasm-bindgen on PATH. The candidate in target/candidate matched both fresh builds and all seven files. Five comparison tests passed. The isolated native test passed with the installed stable 1.100.1 toolchain. The explicit +1.100.1 alias attempted a rustup sync and could not write outside the workspace. No additional toolchain installed. Hosted results are tracked under CI-01.

* QA-04. Two native provider_boundary integration tests passed. They check both directions with the same RustCrypto provider, raw byte conversions and key and ciphertext error mapping. Only the test peer supplies synthetic inputs.
* QA-05. python3 -B test-vectors/extract.py --check --offline reproduced all 80 rows from four cached, hash-verified ACVP files. SHA-256 217a52ae9efd0452fd3a5977d48bfbdf039202e39557e73741fb19f4c4f3e017. Three regression tests passed. CI checks the fixture without rewriting it.
* QA-06. npm run test:kem and npm run test:browsers passed direct native Rust ↔ Node OpenSSL 3.5.8 exchange, the WASM suite and all three Playwright engines with two workers each. Separate processes exchanged only synthetic test data over local pipes.

* SEC-03. python3 -B security/verify_npm.py checked 19 installed npm packages against SHA-512 verified cached archives, 950 package files and six executable links. The 47 absent optional packages remain unverified. Six local regression cases passed. The web workflow checks before invoking Playwright. The same check passed on the hosted Ubuntu web runner.

* OPS-02. Six tests in scripts/test_work_queue.py passed. The coordinator now sees unresolved prerequisites and explicit blockers separately from eligible work. Broken delimiters, a missing table separator and repeated prerequisites fail validation.

* SEC-04. python3 -B security/inventory.py --cargo-only verified 53 locked registry archives and 1,714 extracted files. Four inventory tests passed, including missing, changed and extra files. The web CI job now checks these inputs before the first workspace build. The local report SHA-256 is a1d1abfc5d2099c28de3e7ad3c7dc367696f52c09867710f389c618ac3e82e2f.

* QA-07. npm run test:lifecycle passed 2,048 sequential exchanges and 128 batches of 12 interleaved operations. Both borrowed views were cleared and key disposal checked on success, throw and synthetic AbortError rejection. WASM linear bytes stayed at 1,179,648 and 1,245,184 after the respective warmups. No JS heap or interruption guarantees.
* REL-05. The npm sbom command rejected the versionless workspace root. The local generator instead uses the existing locked inventory without changing project identity. Three component tests passed. The [offline schema check](security/README.md#component-lists) passed for 32 WASM build components and 66 npm development components. The optional validator was installed only in ignored target/schema-validator. The two inventories are unsigned and exclude the validator and toolchain.

* QA-08. npm run test:package passed the strict installed-package TypeScript consumer and eight compile-only negative checks. Node rejected the three undeclared import paths, exposed only the expected key handle methods and passed manual agreement with explicit clearing. The public WASM asset remains intentionally resolvable. Module exports are an API boundary, not a security sandbox.

* PERF-02. [Five native and five Node processes](benchmarks/README.md#five-process-series--2026-12-19) passed agreement before timing. The driver checked unchanged artifact hashes and recorded ranges in target/local-performance.json. Three parser and summary tests, rustfmt, focused Clippy and Node syntax checks passed. Native keygen p50 ranged from 6.875 to 21.250 µs. No speedup claim. PERF-01 remains separate.

* CI-03. The workflow now installs Clippy for the web job and denies warnings in native and WASM Clippy and native rustdoc, with both default and all features. Extracted the six commands from checks.yml with Ruby YAML and ran them offline with installed Rust 1.100.1, omitting only the redundant rustup version selector. All six passed locally. The hosted run above followed these local checks.

* OPS-03. Removed 14 obsolete files and 15 associated build outputs after comparing the source files with the preserved branch. Locked Cargo metadata lists only core, web and the ACVP harness. All-feature workspace tests passed. Two clean rebuilds matched the existing seven-file experimental.2 archive byte for byte.

* REL-07. The [revision comparison](docs/reproducibility.md#match-selected-inputs-to-a-reviewed-commit) matched all 16 selected build inputs to 7b5b689 and rejected the previous 0835684 revision. Two fresh builds matched the local experimental.2 archive and all seven members. Seven reproduction tests passed locally. The new comparison script postdates the hosted run. No remote artifact identity or signed provenance is claimed.

* LEGAL-01. The owner selected Apache-2.0 for first-party code. GitHub returned enabled=true for private vulnerability reporting. No report was submitted. Locked all-feature workspace tests, offline cargo-deny including private workspace packages, package installation, seven reproduction tests and three component tests passed. The new local archive under target/apache-candidate contains eight members including the official license. Two rebuilds matched SHA-256 7a839a8c74357ffe477f5adcacbc32e2d2638828cd645b7051ac70542fea0f1e. This unpublished candidate supersedes the older local seven-member archive for testing and postdates hosted CI. Review third-party obligations before distribution.

See [the queue](BACKLOG.md) for active work and external gates.

## Current working tree · SDK 0.1.0-experimental.2

The experimental.2 work started at 6bf7ba5. The checkout subsequently advanced from 0835684 to 7b5b689. The historical baseline below records the previous snapshot.

* [Scoped SDK](docs/decisions/0002-scoped-sdk.md) methods now clean up on success, exceptions and rejected promises. Manual methods remain available. Strict TypeScript consumer and offline package installation passed. Rejected malformed, detached and misleadingly sized public inputs. Initialization recovered after invalid WASM bytes.
* Native and WASM builds, formatting, Clippy and rustdoc passed. Five native unit tests by default, seven with QS01, plus two provider boundary tests and the 80-case ACVP suite. Added checks for all 2,272 truncated key and ciphertext lengths and provider cleanup trait bounds.
* Rebuilt SDK, demo and separate vector harness. Node and the three Playwright engines passed the ACVP run and bidirectional Rust and OpenSSL exchanges. Each browser also ran two module workers concurrently. Each lifecycle check interleaves 16 key scopes. Chrome demo regression passed.
* Node test:lifecycle observed 1,179,648 bytes of WASM linear memory both after 128 warmup exchanges and after another 2,048 sequential exchanges. This check says nothing about JS heap growth, allocator internals or complete erasure.
* [Dependency checks](security/README.md) passed for the locked product graph. Two duplicate-version warnings and a toolchain provenance concern are recorded there. The hosted result is recorded under CI-01.
* Local dist/quantumshield-sdk-0.1.0-experimental.2.tgz is 29,074 bytes. SHA-256 e8ea7c455d516cc8dc8eddb50063e5a9445006a6f4bfaea9b69ec9654b82d923. The SDK WASM digest is unchanged from the earlier snapshot.

## Historical baseline · SDK 0.1.0-experimental.1

Started from main at 1ab0edb, clean and one existing commit ahead of origin/main. The 32 tracked paths included a two-member Cargo workspace, prototype QS01, a private npm SDK, and Vite client. Only the combined workspace built for wasm32 initially. The isolated core inherited wasm_js from the web crate through feature unification. Both pre-existing native tests and Chrome demo passed. No CI, external vectors, Node initializer or release policy was present.

Phase 0 baseline and the first Phase 1 KEM slice are implemented locally. No new commit, push, publication, license selection or global tool installation.

## Changes and decisions

* Replaced product instructions in AGENTS.md. Added architecture, threat model, security policy, roadmap, ADR, provider research, contribution and change records.
* Retained the existing provider. Moved target-specific entropy support to the core and replaced the panicking convenience call with private fallible sampling. js-sys was already locked and is now used directly without default features to copy shared secrets into JS without an intermediate Rust Vec. The bindings still expose secret bytes to JS.
* Added kem.rs and typed raw APIs. Kept QS01 in explicit qs01-demo modules, separate app assets and regression tests. SDK now exposes initializeKem. No change to QS01 packet encoding. The older local dist/quantumshield-sdk-0.1.0.tgz is a different prototype. Use dist/quantumshield-sdk-0.1.0-experimental.1.tgz for this snapshot.
* Added public fixtures and hash-checked extractor, isolated tests/acvp WASM harness, tests for the SDK and package, native peer and baseline benchmarks. Added a CI definition with pinned action revisions. No hosted runner has executed it.

## Local verification

Apple M4, 16 GiB, macOS 27.2.1 arm64, rustc and Cargo 1.100.1, wasm-pack 0.15.1, wasm-bindgen 0.2.130, Node 24.22.0 with OpenSSL 3.5.8, npm 11.19.1, Python 3.15.2, Playwright 1.66.1. Installed Rust targets were aarch64-apple-darwin and wasm32-unknown-unknown. Browser downloads occupy about 1.2 GiB in ignored target/browsers.

| Check | Evidence |
| --- | --- |
| cargo fmt, native and WASM Clippy with warnings denied, cargo doc with warnings denied | Passed |
| Locked native build and isolated plus workspace wasm32 builds | Passed after entropy fix |
| cargo test --workspace --locked, then --all-features | 2 unit tests plus one ACVP suite by default. 4 unit tests plus one ACVP suite with QS01. No failures. |
| [ACVP samples](test-vectors/README.md) | All 80 selected cases passed on native and in a separate WASM harness in Node, Chromium, Firefox and WebKit. Provider-level fixtures include expanded keys for testing only. |
| npm run build, npm run build:vectors | Strict TypeScript, release SDK, separate demo and separate test WASM built successfully |
| npm run test:kem | Node WASM to native Rust and Node OpenSSL in both directions. Missing Web Crypto rejected for keygen and encapsulation, followed by recovery. |
| npm run test:browsers | Chromium 161.0.8219.4, Firefox 162.0.1, WebKit 27.2. All passed bidirectional native and OpenSSL exchange. Main realm and worker ran SDK agreement, malformed input, key checks, implicit rejection and disposal. |
| npm test | Installed Chrome passed QS01 two-session exchange, wrong-key, mutation and reload checks |
| npm run test:package | Seven files, local offline installation and SDK call passed. No demo or vector entry points exported. |
| [Benchmarks](benchmarks/README.md) | Single local baseline, no comparative claims |

An early test driver exhausted the Node heap during local pipe handling. Replacing the manual readable-event loop with a bounded async iterator resolved the observed failure. Firefox initially could not locate its profile. The macOS test uses workspace-local process-specific home directories. All three engines passed together after these changes.

Artifact SHA-256 for the local experimental tarball is 68419cca15b737b9c839a55c531ed129c2bb0c22b7f6a1dd37bce5a310e60a96. SDK WASM SHA-256 is d5ac5671a6e5a583bf7f4d65989d1e14decceabfcdf10c02048f6df57f7a5852. These are local observations without signatures or provenance attestations.

## Release blockers and next steps

1. Obtain second review of the entropy wrapper, generated glue, memory lifecycle and typed API. Review distribution notices, tool provenance, optional npm packages, SBOM completeness and independent audit requirements. The local automated screens cover a limited scope.
2. Repeat hosted CI for the final candidate and validate installations across target runners. Test Safari, mobile, Edge, other OS/CPU pairs and downstream bundlers before any compatibility promises. Automated WebKit does not establish Safari support.
3. Expand resource checks across devices and assess timing, formal verification feasibility, browser performance and artifact provenance. No exhaustive assurance claims.
4. Evaluate independent provider options, then choose a reviewed protocol before product encryption or hybrid features. No file encryption, signatures, key storage, anti-replay, identity or forward secrecy in the KEM. Keep deployment blocked pending applicable gates.
