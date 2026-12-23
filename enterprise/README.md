# Enterprise data protection · private experiment

Use synthetic data only. This Rust library encrypts individual binary records under bank-controlled policy. The [TypeScript client](web/README.md) calls a trusted backend. The existing ML-KEM SDK remains separate. These records have no post-quantum transport, independent audit, real bank adapter or production approval.

## Private offline walkthrough

From the repository root run `sh enterprise/demo.sh` with the cached Rust dependencies, root npm tools and matching Playwright Chromium installed in target/browsers. Close the window to end the session. Use `sh enterprise/demo.sh --test` for the automated Chromium, Firefox and WebKit sequence. Playwright opens the page offline and binds a private serial test pipe to the Rust process. No HTTP listener or real credentials are involved.

1. Save a synthetic balance, read 100 cents and inspect the ciphertext prefix at revision 1. Tamper with a copy while online as owner. Expect Denied and an unchanged original.
2. Rotate the key and inspect version 2. Read the same balance. Save with a lost reply. Expect Indeterminate. Check the receipt for revision 3 without resubmitting. Read 200 cents.
3. Switch to guest and try reading. Restore owner, take the provider offline and try again. Both reads must be denied. Restore service and verify the balance. Revoke the owner and verify read and write denial. Reset and verify the old record is gone.

The controller can simulate access changes and discard the scenario. It does not authenticate a user. This serial in-memory example retains up to 64 receipts, shows only four-byte synthetic values and cannot recover after process exit. Session activity is transient UI feedback, never an audit log. Closing or revoking cannot retract earlier disclosures. See [flow coverage](FLOW.md) for separate SQLite and restart tests.

## Native integration

The host implements [KeyProvider](records/src/lib.rs) for its own authenticated backend. The implementation owns a workload identity or credential supplier and resolves a logical KeyRef to a specific authorized key. No credentials enter an Envelope. Pass the adapter by reference. For a minimal runnable example see [the smoke test](records/tests/basic.rs). The synchronous interface belongs on a bounded backend worker with provider deadlines. Do not block a UI thread.

1. Authenticate the user and service. Authorize the requested action, derive the expected tenant and record IDs from trusted state, and select purpose, revision and logical key generation. All fields are nonzero. Use non-sensitive opaque IDs because providers may log context.
2. Call `encrypt(&provider, &context, input)`. Accept 1–1,048,576 bytes. Each write generates a fresh 32-byte data key and 12-byte nonce with fallible OS entropy. The adapter protects the data key against the exact context binding. It must return 1–4,096 protected bytes. Persist the three envelope columns and trusted revision atomically.
3. For reads, enforce allocation bounds before loading data. Resolve the expected context independently of stored metadata. Use `transaction::read_committed` when the host can supply an independent reference to the exact committed record. The underlying `decrypt` function authenticates a supplied snapshot and leaves freshness to the caller. The adapter must authorize each unwrap, verify the authenticated context, bound response sizes and return exactly 32 bytes via DataKey::from_provider. Borrow the result using `as_slice()` and drop it promptly. Zeroization is best effort. Host inputs, OS buffers, temporary copies and process compromise are outside it.
4. Deny unknown keys, unapproved versions, stale revisions and unauthorized users. Never fall back to another provider. Keep errors private. Audit the operation class, coarse outcome and opaque correlation reference through the host. Exclude record contents, credentials, provider exception strings and keys. No automatic logging, telemetry or network access in the library.

The experiment uses AES-256-GCM with a 16-byte tag appended to ciphertext. The data AAD combines the versioned fixed-width binding, a content-purpose suffix and protected key bytes. Context integers are big-endian. The [Node test peer](records/tests/peer.mjs) independently exercises this layout. No stable file or storage encoding is approved.

## Connecting a bank-managed key service

Implement [kms::Client](records/src/kms.rs) inside the bank backend when the service can authenticate the exact binding and confirm the immutable resource used on **both** operations. The client owns the authenticated connection and credential renewal. Pin the endpoint, account and algorithm there. Require workload authorization, bounded decoding, timeouts and private errors. Never populate the response identity by echoing the requested identifier. Reject services that cannot supply this evidence for this adapter.

Create `Pinned::new(client, tenant, key, resource)` from trusted configuration and pass the result to `Guarded::new` with the current bank policy. Use separate instances per tenant and key generation. Supply a canonical resource of 1–4,096 printable ASCII bytes without spaces. The adapter compares the returned identifier exactly. The client must reject mutable aliases and validate provider-specific syntax. A successful wrap must carry a self-contained authenticated blob of 33–4,096 bytes. A successful unwrap must return exactly 32 bytes. Length checks cannot establish that the client performed authenticated wrapping. Keep transient responses in zeroizing buffers and clear any other client or SDK copies.

For short-lived workload credentials, pass `Leased::new(acquire)` to `Pinned::new`. The bank callback receives the operation and returns a [ClientLease](records/src/kms.rs) bound to that operation and a single authenticated workload generation. The callback may renew credentials before dispatch. Preserve the same approved workload, account, endpoint and key resource. Never switch identities or refresh a lease in place. The library checks the lease before dispatch and again on success. A stale or unavailable lease suppresses the result. A later request acquires its own lease. A suppressed result cannot undo a remote operation. Disable implicit retries in the underlying client.

The bank enforces identity and expiry at dispatch and protects all credential copies. These checks are snapshots. Keep the end-user policy and final host authorization independent of workload renewal. No token, password or service identity belongs in record metadata or browser configuration.

[Offline contract tests](records/tests/kms.rs) exercise this boundary. No vendor SDK, service endpoint, hardware token or credential is bundled. Require sandbox evidence under BANK-08 before attributing support to any service.

## Current-record reads

Bound database reads at the driver before materializing any fields. Pass the borrowed binary columns to `Envelope::from_columns(wrapped, nonce, ciphertext)`. It checks the wrapped field (1–4,096 bytes), nonce (12 bytes) and ciphertext including the tag (17–1,048,592 bytes) before copying. Provider-specific requirements still apply. The constructor verifies lengths only. Both transactional read functions reject invalid envelope lengths before acquiring a permit. The host must authenticate and authorize the request before loading data, including when malformed input skips the permit callback.

Use [read_committed](records/src/transaction.rs) when two writers can prepare different valid encrypted records for the same context. The permit must dereference to the bank's independently trusted committed envelope. The function checks the nonce, wrapped key and ciphertext against that reference before key access and again before delivery. A second read from the same untrusted database cannot establish which candidate won. Bound both inputs before loading them. The test host uses a borrow of its in-memory authoritative row.

The lower-level `read_current` compares context only. Use it when the bank separately enforces the binding to the winning encrypted bytes. Give [read_current](records/src/transaction.rs) an authorized snapshot, an acquisition callback and a synchronous delivery callback. Each acquisition must check the same principal and session generation, resolve the latest trusted context and return a permit that protects the decision while held. The first permit is released before key operations. After authenticating the record, the library acquires a second permit and checks the entire context again. A stale record, failed check or failed authentication skips delivery.

Keep the delivery callback short. Do not reenter the protected store. Plaintext is borrowed only during this callback. The host controls any copies and subsequent transmission. A guard that cannot prevent concurrent revocation or updates cannot guarantee freshness during the handoff. The single-threaded [test host](records/examples/test_host.rs) models the handoff into a response buffer. The [native regression](records/tests/transaction.rs) exercises changes between acquisitions.

## Bank authorization

Use [Guarded](records/src/policy.rs) around the bank adapter. Its `Policy` implementation holds the authenticated session and immutable principal generation. The guard checks that exact identity before the provider call, after a successful call and again after the observer acknowledges success. Authorization must be repeatable. A session revoked during acknowledgement receives no result even if the provider event says Allowed. The host can reject expired credentials, forbid one direction or enforce tenant and record rights. An unsuccessful observer suppresses the result. Events contain only operation and outcome. They describe the provider call, not successful content authentication, delivery or database commit. Enforce final authorization again at the host release or transaction boundary. The low-level KeyProvider trait alone cannot enforce the bank's policy.

```rust
use quantumshield_records::{Context, Envelope, Error, KeyProvider, encrypt};
use quantumshield_records::policy::{Guarded, Policy};

fn protect<P: KeyProvider, A: Policy>(
    session: &Guarded<P, A>, trusted: &Context, bytes: &[u8],
) -> Result<Envelope, Error> {
    encrypt(session, trusted, bytes)
}
```

Construct a session with `Guarded::new(bank_adapter, authenticated_policy)`. The host supplies both objects and controls credential refresh. Keep the unguarded provider private to that integration. [Synthetic tests](records/tests/guard.rs) exercise a revoked session and unavailable audit sink.

## Rotation, recovery and custody

For planned rotation first direct new writes to the approved generation. Keep old reads under separately authorized policy during migration. Use `Change::rotate` with a session-bound `RotationStore`, the old and new adapters, trusted old context, candidate source envelope and a strictly newer key version. The host must authorize both permissions before returning an independent bounded copy of the committed source from `source`. A different context or different encrypted bytes rejects the operation before key access. Keep the authoritative copy outside the rollback domain of the candidate. Release storage locks before returning. The function authenticates the old record and prepares a fresh encrypted copy with the next revision. The original stays untouched on failure. Changing the authenticated wrapping bytes requires re-encryption here. No KEK-only rewrap is claimed.

The returned single-use `Rotation` holds the old encrypted snapshot and new candidate. Budget memory for both. In `commit_rotation`, reauthorize the transition and compare the old context and all source envelope fields in the same transaction that installs the new record. Reject concurrent changes even if the revision still matches. Handle uncertain commits through the bank's operation journal. The generic `Tracked` write handle alone cannot verify a migration source. The low-level `prepare_rotation` assumes the caller has independently verified the committed ciphertext and will enforce the same checks at commit.

Use [Change](records/src/transaction.rs) to prepare a create or replacement. A candidate borrows one host store and consumes itself on commit. Implement AtomicStore on a session-bound handle. Within one durable transaction, reauthorize the transition, compare the complete expected context and store the envelope with the next trusted context. Creation requires an unused identity at revision one. Retain tombstones to prevent reuse. A timeout after dispatch is Indeterminate unless the host can prove an abort. The in-memory examples only model this contract.

For client edits, call `Change::conditional` after authenticating the session and authorizing the target. Build `TrustedState` from the host's authoritative state. Translate explicit creation to `Precondition::Create` and an observed revision to `Precondition::Match`. Reject missing fields, zero revisions and invalid encodings before this step. The [test pipe](records/examples/test_host.rs) uses a reserved zero marker for creation internally. The host must prevent revision reuse, including after deletion and recovery. Each change of key or contents advances the revision. Initial comparison avoids unnecessary provider calls. Commit still requires the atomic check described above.

On conflict discard the candidate, reload and reauthorize. On ambiguous storage failure reconcile the actual operation and committed contents (another writer may have won the same revision) before retrying. Record completion, reconcile backups and retention, then retire the old generation. Revocation does not erase existing plaintext or undo prior releases. Emergency compromise, recovery and destruction remain bank policy decisions. A valid replay with stale trusted state cannot be detected by the library alone.

## Reconciling an uncertain write

For tracked rotations implement [RotationJournal](records/src/receipt.rs) on the authenticated backend. Retain the trusted original context, target key version and fresh operation ID independently of storage before submission. Pass `TrackedRotation::new(&journal, original, target_version, operation)?` as the store for `Change::rotate`. The journal must enforce operation uniqueness across writes and rotations. Inside `rotate_once`, reauthorize, compare the exact source and its context and atomically install the replacement and immutable `RotationReceipt`.

If the acknowledgement is lost, reconstruct the handle under fresh authority from the retained intent and call only `confirmed()`. The lookup checks the operation ID and both full contexts, including the old and new key versions. A match confirms a historical transition. It does not authenticate the current ciphertext or establish that a previous key may be retired. Missing evidence leaves the result unknown. Never retry automatically. Reserve the same identifier space for both operations. Restrict lookup by operation kind as well as principal so a write cannot confirm a rotation or vice versa.

For tracked writes implement [Journal](records/src/receipt.rs) on a handle bound to the bank's authenticated tenant, principal, record and purpose. Allocate a fresh opaque nonzero 128-bit operation ID before submission and retain it independently of the payload. Decode the [web ID](web/README.md) as a big-endian integer. Construct `Tracked::new` with that ID and trusted scope and pass the handle to `Change::conditional` as its store.

Authorize the transition, enforce operation uniqueness, compare the expected context and persist the record and immutable receipt in one durable transaction. Reject duplicates even with a different payload. Retain uniqueness across backup recovery and expiration. Authorize every lookup against the bound principal and record. The identifier alone conveys no rights.

After a lost acknowledgement call `Tracked::revision` under fresh authority with the original operation ID. It returns the historical committed revision. A later write may already have superseded it. Missing or expired evidence leaves the outcome unknown. Never infer an abort or automatically resubmit. The test host models one identity with up to 64 volatile receipts and fails closed at capacity. It provides no persistence or production identity checks.

### Storage integration test

Run `cargo test --frozen --features synthetic --test journal` from enterprise/records with Python 3.11+ and its sqlite3 module. The [Rust test](records/tests/journal.rs) retains an ephemeral provider while separate [SQLite processes](records/tests/journal_peer.py) operate on a temporary database. The database receives encrypted fields, revisions, key versions, operation kinds and synthetic operation and principal identifiers. Each lookup opens a new connection. The test interrupts writers before and after commit and coordinates two competing processes.

This single-record fixture fixes the tenant, purpose and logical key ID. It simulates principal names without authenticating them. The interruption test covers storage process exit. The bank must separately establish credential validation, provider continuity, durable recovery, trusted revisions and rollback protection.

### Backup reconciliation

Quarantine restored storage until the bank reconciles it with current authority outside the rollback domain. Match the exact winning encrypted record, complete operation history, principal bindings and deletion markers. Prevent writes and key release while the authority is unavailable or inconsistent. Preserve identity retirement and operation uniqueness across recovery. Obtain authorization again before resuming service.

The rotation test shares the current row and a single receipt primary key with ordinary writes. It checks both directions of ID reuse, rejects a write under a stale generation at the correct revision, then verifies a new write and both kinds of historical receipt after backup. Rust retains the authoritative encrypted source and both ephemeral providers. SQLite compares the entire source image and commits the replacement, revision, key version and principal-scoped receipt in one transaction. Each writer exit has a distinct expected process status. Reopening checks rollback before commit and receipt visibility after a lost acknowledgement. This models one fixed transition and a static principal policy. It does not test power loss, real session revocation or independent recovery of the host authority.

The SQLite restore test retains an exact image in Rust memory before comparing backups. A disconnected writer can create a second valid record with the same revision and operation history. The test rejects that branch, a stale backup, lost receipt history and restoration of a retired identity. It opens only the checked bytes. This fixture assumes the authority remains intact. Recovery when the authority itself is rolled back or lost requires an independent bank recovery procedure.

### Application restart test

Run `cargo test --frozen --features synthetic --test restart` from enterprise/records. The [standalone test](records/tests/restart.rs) launches fresh Rust application processes against the same temporary SQLite file. The parent holds the ephemeral wrapping key. Each application uses a pinned test client over private pipes. Only synthetic transient data keys, protected keys and test metadata cross those pipes. The database receives encrypted fields and associated metadata.

The writer loses its acknowledgement. A new process resolves the receipt and authenticates the record. Other processes exercise revoked authority, disconnection, restored access and a different wrapping key under the same logical identifier. This test assumes the original provider remains available for successful recovery. It demonstrates neither restoration of a lost key nor provider disaster recovery. No real credentials or network endpoints are involved.

## Synthetic provider

The optional `synthetic` feature supplies an ephemeral provider with a fresh process-local wrapping key and a single atomic nonce counter. Never fork, duplicate, snapshot or restore a provider. Restart loses access. No key import, persistence or hardware claim. Each interoperability case transfers a fresh ephemeral test key over a local pipe to Node. Rust and Node each produce two distinct authenticated wrappings of the same data key. Both peers verify that the original record opens and substituting the alternate wrapping fails content authentication. The test pipe is private to the harness. Exclude this feature from real integrations. The default library supplies no implicit provider. See the [provider assessment](../research/bank-providers.md), [formats](../research/bank-formats.md), [PQ decision](../research/bank-pq.md) and [threat model](../THREAT_MODEL.md).

## Internal assessment

Use the [private assessment brief](../security/audit/RECORDS.md) to reproduce the checks in a fresh source copy and verify the resulting local evidence.

## Local checks

With Python 3.11 or later, the root project tools and Playwright engines installed, run the following from the repository root.

```sh
cargo fetch --locked --manifest-path enterprise/records/Cargo.toml
python3 -B security/test_records_inventory.py
sh enterprise/check.sh
```

The check uses frozen Cargo resolution after preparation. It covers formatting, the default build, Clippy, Rust tests, Rustdoc, strict TypeScript checks, a Node/OpenSSL peer and a synthetic Rust host over local pipes. Desktop pages use Playwright bindings with network access disabled in their contexts. The four-byte test bridge is a test fixture, never a service protocol. The separate enterprise workflow includes cargo-deny and npm installation checks. No mobile device or cloud account is required.

## Reviewing dependency updates

Before compiling, the check compares the isolated manifest, lockfile and Cargo metadata against [the pinned inventory](records-inventory.json). It verifies the SHA-256 of every registry archive and compares installed files against those archives, excluding the root .cargo-ok marker. It requires the standard Cargo registry cache. Feature lists come from default and all-feature metadata resolution across targets. They describe the graph and cannot establish what survived linking. The inventory excludes toolchain integrity, changes after verification and third-party provenance. The private KEM SDK has separate evidence.

For an intentional update, fetch the locked dependencies and run the following from the root.

```sh
python3 -B security/records_inventory.py --candidate
diff -u enterprise/records-inventory.json target/records-inventory.json
```

Review each changed source, checksum, feature, license and advisory before replacing the baseline. The candidate command leaves the baseline intact. Re-run the local checks after review. Never resolve a failed integrity check by blindly accepting the candidate.
