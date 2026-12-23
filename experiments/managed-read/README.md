# Private managed read trial · PQ-11, PQ-13 and PQ-14

This is an isolated online evaluation of the [PQ-08 admission criteria](../../research/pq08-admission.md). The owner selected [managed online first](../../docs/decisions/0006-delivery.md). No public API, protocol selection, device key storage or approved bank connection. Use only synthetic records.

## Run locally

From the repository root with installed project tools, cached Cargo inputs, Node 24, OpenSSL CLI, Playwright engines and a reviewed wasm-bindgen 0.2.130 binary:

```sh
sh experiments/managed-read/build.sh
node experiments/managed-read/authority-test.mjs
node experiments/managed-read/recovery-test.mjs
node experiments/managed-read/loopback.mjs
node experiments/managed-read/test.mjs
```

Set WASM_BINDGEN to a binary matching scripts/bindgen_release.py if the local target/verified-tools path is unavailable. The build uses a separate frozen workspace and the project TypeScript compiler. Loopback needs permission to listen on an ephemeral 127.0.0.1 port. The certificate helper uses /dev/stdin. Tested on macOS only.

## Actual data path

1. An ephemeral HTTPS endpoint requires a new TLS 1.3 connection, X25519MLKEM768 as its only group and the enrolled synthetic client certificate. The client verifies server identity, pin, version, fresh handshake and observed group. Both use Node's OpenSSL provider. Certificate authentication is classical P-256. No TLS credentials are provided to the page.
2. On the allowed request the server runs a private native Rust example. It creates one ephemeral encrypted row with the existing synthetic records provider, checks the committed image and uses the Rust session policy before releasing the fixed example via a private process pipe. The test service has a single route, record, scope, revision and sequence. The native process exits after one read. The Node host separately reserves the operation in SQLite before starting that process.
3. Node decodes the application fixture and runs the same policy compiled to WASM before the application callback. The client denies local replay. The host rejects a second session with the same stale checkpoint before another native read. A later request after service revocation is denied. Synthetic JSON copies may remain in JS memory.
4. Chromium, Firefox and WebKit run the WASM policy matrix with an in-memory adapter. These tests exercise policy, lifecycle and buffer handling only. Browser Fetch cannot supply the actual negotiated group. A real trusted TLS terminator must enforce the profile before releasing data. Never trust a request header or a user-supplied flag as negotiation evidence.

The hybrid exchange is provided by TLS. This experiment neither rewrites TLS in Rust nor connects the standalone RC3 KEM to a custom envelope. It does not provide offline decryption, a post-quantum signature, production enrollment or resilient storage. The independent Go test below covers transport only.

## TypeScript usage

The consuming application supplies an independently trusted module and a session-bound Host. The first initialization selects the module for that realm. Verify its origin, size and digest through a trusted build before calling initializePolicy. The RC3 hash is for a different module.

```ts
import { initializePolicy, type Host } from './dist/client.js';

export async function readOnce(
  wasm: Uint8Array<ArrayBuffer>, host: Host, scope: string, lastSequence: bigint, minimumRevision: bigint,
  use: (bytes: Uint8Array) => undefined
) {
  const policy = await initializePolicy(wasm);
  const session = policy.connect(host, {
    profile: 'managed-online', scope, lastSequence, minimumRevision
  }, 5000);
  try {
    return await session.read(use);
  } finally {
    session.dispose();
  }
}
```

See [the integration test](test.mjs) for a runnable Node host and [the scenarios](scenarios.mjs) for denial cases.

- The trusted host binds one nonzero 32-character lowercase hex scope to the tenant, principal, purpose, record and policy generation. Never resolve permissions from the response. A changed binding requires a new session.
- The host's current() must synchronously return a trusted grant or null. A positive u64 sequence identifies a single request. A positive u64 revision identifies its authoritative record version. Use bigint. The host must allocate sequences durably, serialize revocation and check authoritative state at dispatch and release. A grant must still match after the response. Failed attempts consume their sequence once admitted.
- receive(grant, signal) must check the actual authenticated channel, authorize the requested operation on the server and return the observed scope, sequence, revision and exclusively owned bytes. No fallback or automatic retry. Reject missing evidence. Enforce size limits before allocation. The WASM check cannot protect plaintext already exposed to a compromised adapter.
- read borrows 1 to 1,048,576 bytes synchronously. The callback receives a private copy sized to the payload, even for a view into pooled storage. The client clears the original view before handoff and the copy on return or throw. Budget memory for both. The client checks expiry after synchronous authorization and before dispatch. Finish all consumption before returning. Do not retain, transfer or log the buffer. A false result can also mean the callback threw after receiving data. Cleanup is best effort. A timer does not force a stalled host to stop. Disposal signals cancellation and prevents future delivery through this session.
- On each connection the trusted host must supply lastSequence (the last consumed request, zero only for an unused scope) and minimumRevision (the positive lower bound for this record). Restore both from trusted state before reopening a session. Never infer them from the incoming response. A fresh session denies sequences at or below lastSequence and revisions below minimumRevision. It cannot detect rollback of the trusted checkpoint itself. Missing or unsupported profiles fail before dispatch. There is no automatic offline mode. Cross-process replay, backup rollback, conflicting valid ciphertexts for the same revision and audit durability remain server responsibilities. Resetting the test service creates a new fixture. No persistent replay guarantee is implied.

## Independent TLS peer · PQ-15

Run `GO=/absolute/path/to/go sh experiments/managed-read/peer.sh` with Go 1.26.12. This separate check uses only the Go standard library with cgo, module proxy and automatic toolchain downloads disabled. The executable and cache stay in the ignored target directory. The local macOS arm64 test used the [official Go archive](https://go.dev/dl/) go1.26.12.darwin-arm64.tar.gz with SHA-256 8b4ad658d0e26c675a8ea1577dd19720e0abaa71d1b74745fb780e271889674d verified before extraction under target/pq15-tool. No Go dependency enters Rust, WASM or npm.

A Go [crypto/tls](https://pkg.go.dev/crypto/tls) client verifies the Node server, then the endpoints reverse roles with fresh credentials. Only public certificates, the ephemeral port and test status cross the setup pipes. The clients require verified chains and report the negotiated TLS 1.3 group X25519MLKEM768 with no session reuse. The Go server enforces that group and client authentication. The Node server requires an exact client certificate and allows only that group. The Go client also attempts a missing certificate, wrong hostname and classical-only group between two successful requests. Only the two authorized requests may reach the Node producer. This checks transport interoperability with another implementation. It does not evaluate browser TLS, a Rust TLS provider or offline object encryption.

## Synthetic online authority · PQ-19

The test server uses Node 24 node:sqlite with a separate temporary database under the ignored target directory. Only an opaque scope, sequence, authorized revision and revocation state are retained. The test maps the one pinned mutual TLS client to a fixed grant. Never derive that grant from a request. One scope represents one policy generation. Revocation is terminal and re-enrollment requires a new scope.

The conditional update reserves a strictly increasing sequence against the exact authorized revision before starting the producer. This commit survives the producer exiting without a response. Failure costs a sequence. Use a fresh authorized grant after interruption. Never assume that reservation means successful delivery. Both counters use fixed-width decimal text for full unsigned 64-bit ordering.

A second transaction takes the SQLite writer lock, checks that the grant is still current, and holds it through synchronous response enqueue. A later claim, revision advance or revocation before that check suppresses delivery and clears the candidate. Keep the enqueue synchronous and bounded. The lock cannot retract queued bytes. The local backend sees transient plaintext before this final check.

The tests cover competing processes, abrupt exit immediately after reservation, stale sessions, supersession, authority changes and provider failure. They assume an intact trusted database. They do not prove resilience to storage tampering, availability under sustained contention or persistent key custody.

### Offline restore admission · PQ-21

Stop writers and isolate the candidate database before recovery. Use `restoreAuthority(path, trusted)` for a restore. The ordinary `authority(path)` constructor assumes a fresh fixture or an already admitted live store and cannot detect a restored file. The independent authority must provide the complete current set of scope IDs, last consumed sequences, minimum revisions and boolean revocation flags, including retired scopes. Never derive that reference from the backup being checked.

The restore check compares all rows under an exclusive SQLite transaction before returning a live handle. Missing, duplicate, extra or divergent entries fail closed. Keep other writers stopped until the host has completed its own admission checks. The rehearsal copies only closed test databases. It assumes an intact schema, a trusted path, stable external authority and no rollback after admission. The independent checkpoint is modeled in memory. Atomic replication to an external store and recovery of actual records or keys remain untested.

## Browser TLS negative control · PQ-20

Run `sh experiments/managed-read/browser-tls/check.sh` from the repository root with the same Go toolchain as PQ-15 and installed Playwright engines. The check starts a separate Go listener on loopback for each desktop engine. Only the local navigation is routed through to the listener. It accepts TLS 1.3 with X25519MLKEM768 as its sole permitted group and presents a fresh self-signed P-256 certificate for the loopback IP. No trust store or browser certificate exception is configured.

The server counts TLS 1.3 and hybrid group offers through the Go TLS callbacks. The test requires a remote certificate alert per observed ClientHello, zero successful handshakes and no HTTP response. The alert labels are specific to the pinned Go toolchain. A timeout or unrelated connection failure is insufficient. Repeated offers by one browser are counted individually. No application request, client identity or record is required.

This demonstrates the advertised group and refusal of the untrusted endpoint on the tested versions. It does not show trusted delivery, negotiated session parameters, client authentication or revocation policy in those browsers. A positive deployment test requires a separately approved isolated trust environment and observation at the browser-facing terminator.

### Firefox server authentication · PQ-22

With temporary profile trust authorized, run `sh experiments/managed-read/browser-tls/check.sh --firefox` from the repository root on macOS. This requires the PQ-20 tools, Python 3 and the tested Playwright Firefox bundle with its NSS libraries. The Python helper uses the native NSS ABI only in this test. Recheck compatibility when changing Firefox builds. Without the flag only the existing negative controls run.

The Go peer keeps both P-256 signing keys in memory. Only the public synthetic CA enters a fresh Firefox profile database. The harness verifies the issuer, TLS version and a fixed HTTP marker. Go checks the negotiated X25519MLKEM768 group and excludes resumption. A second clean profile must reject the same endpoint. Both profiles are removed on normal exit, including assertion failures. After an interrupted process check for leftover target/qs-firefox-* directories before reuse. No system trust changes are required.

This tests browser-managed transport with classical server authentication. It carries no records, authenticates no client and establishes no JavaScript control over group negotiation. Product identity, authorization and downgrade rules remain open.

### Firefox managed read · PQ-23

Under the same temporary trust authorization, run from the repository root with the managed build prerequisites and PQ-22 tools installed.

```sh
sh experiments/managed-read/build.sh
sh experiments/managed-read/browser-tls/check.sh --records
```

[The Firefox host](browser-tls/delivery.mjs) initializes the compiled policy, connects with a synthetic grant and checkpoint, then calls `read` with a synchronous consumer. Playwright supplies the local JavaScript and WASM assets. The markers and all POST requests traverse real loopback TLS. The Go test peer requires the expected origin and a fresh hybrid handshake. It asks the Node parent over a private pipe for the fixed fixture. SQLite reserves the grant before requesting native decryption. PQ-26 supplies the record through a separate write. The second session starts from the same checkpoint and receives HTTP 403 before another invocation. The test checks the callback count, value and cleared borrowed array. JSON strings and browser buffers may retain copies.

Only use synthetic data. Origin checks do not authenticate a client. PQ-25 adds a synthetic session check before grant use. The authority serializes enqueue to the pipe, not network delivery. The browser receives plaintext inside TLS. Its WASM module checks policy, while Firefox negotiates TLS. This exercises neither browser key custody nor offline decryption.

### Host identity binding · PQ-24

Run `node experiments/managed-read/binding-test.mjs` and `node experiments/managed-read/test.mjs` after the managed build. The Node mTLS trial trusts two ephemeral client certificates for transport. The host enrolls one exact leaf fingerprint for a fixed grant. It consults a synchronous host callback with that verified fingerprint before reservation and again immediately before response enqueue. Tenant, principal, record, purpose, policy generation and scope must match the enrollment. Missing or unavailable authorization denies access. A denial after reservation consumes the sequence.

The labels and association with the native fixture are supplied by the test host. It must keep the association current and replace the channel on enrollment changes. No persistent directory, certificate rotation, distributed revocation or institutional approval is implied. This binding does not extend to the separate Firefox server-authenticated trial.

### Firefox session selection · PQ-25

The same `--records` command now exercises two successive sessions in the temporary profile. The Go peer sets a fresh opaque Secure, HttpOnly, SameSite=Strict session cookie over HTTPS. The trusted test harness selects a grant using the public ordinal on its own navigation response. This simulates the output of a login. The read endpoint obtains the ordinal from its in-memory cookie mapping and never trusts an ordinal supplied in the POST. Session routing uses the ordinal on the private host pipe. No token is configured in the SDK.

The trial denies an omitted cookie, an unselected session, a stale sequence and a session whose grant was removed while another session has a fresh sequence. It checks that the cookie name is absent from document.cookie. The test does not establish a human identity, prevent requests by same-origin script or implement institutional session management. A stolen bearer cookie could be reused. Keep the trial isolated, since cookies are not port scoped. Session state expires with the peer process.

### Firefox submission and readback · PQ-26

Run the PQ-23 build and `--records` commands. Firefox generates a synthetic unsigned 32-bit cents value and submits four big-endian bytes as application/octet-stream. The host checks a separate one-use create permission. A private pipe carries the value to `record --submit`, which encrypts the JSON record using the existing native synthetic provider. HTTP 201 follows encryption in process memory. A rejected overwrite must leave the original intact. The process waits for a separate authorized read before decrypting. Firefox compares the recovered value in the WASM-gated callback.

The original PQ-26 test used a single ephemeral row. PQ-31 adds local receipt persistence while the provider remains ephemeral. There is no automatic retry. TLS terminates at the Go peer, and trusted local processes see plaintext. The browser does not encrypt the record itself. The hybrid group applies to transport only. The async authority reserves before waiting and checks again during enqueue. Run `node experiments/managed-read/authority-test.mjs` to verify denial and buffer clearing when a second connection revokes a pending operation.

### Private TypeScript integration · PQ-27

Build with `sh experiments/managed-read/build.sh`. Run `node experiments/managed-read/cents-test.mjs` for malformed replies and the PQ-23 Firefox command for a real round trip. The compiled [adapter](src/cents.ts) is specific to the synthetic unsigned 32-bit cents example. Its fixed endpoints are /submit and /read at the page's HTTPS origin. The test host must separately authorize creation and reading. It provides the trusted WASM bytes, current grant callback and checkpoint independently of the response.

```ts
import {initializePolicy, type Grant, type OnlineSession} from './dist/client.js';
import {submitCents, centsHost} from './dist/cents.js';

export async function example(wasm: Uint8Array<ArrayBuffer>, current: () => Grant | null,
  checkpoint: OnlineSession, display: (cents: number) => void) {
  const policy = await initializePolicy(wasm);
  const client = policy.connect(centsHost(current), checkpoint);
  try {
    const result = await submitCents(125);
    if (result !== 'stored') return result;
    const delivered = await client.read(bytes => {
      display(JSON.parse(new TextDecoder().decode(bytes)).cents);
    });
    return delivered ? 'delivered' : 'stored';
  } finally { client.dispose(); }
}
```

Invalid input rejects with RangeError. A valid 403 gives `denied`. Timeout, cancellation, ambiguous status or a malformed acknowledgment gives `indeterminate`. Never retry automatically. A successful submission only acknowledges ephemeral storage. A failed subsequent read does not undo the write. The consumer must be synchronous and must not retain the borrowed bytes. Decoded values and strings are outside the buffer cleanup guarantee.

The fixture requires exact JSON field order, decimal string counters, an uncompressed body under 1024 bytes with matching Content-Length and no-store caching. The adapter checks these constraints before returning data to the existing policy client. JavaScript cannot enforce the negotiated TLS group. The test peer enforces it. The browser has no backend key initialization step.

### Text, serialized JSON and bytes · PQ-28

From this directory run `sh build.sh`, `node formats-test.mjs`, `node cents-test.mjs` and, with temporary trust authorized, `sh browser-tls/check.sh --formats`. Each format runs in a separate synthetic session with an independent one-use write and read grant. Use the same trusted inputs as PQ-27.

```ts
import {initializePolicy, type Grant, type OnlineSession} from './dist/client.js';
import {textHost, submitText, decodeText} from './dist/records.js';

export async function textExample(wasm: Uint8Array<ArrayBuffer>, current: () => Grant | null,
  checkpoint: OnlineSession, display: (value: string) => void) {
  const policy = await initializePolicy(wasm);
  const client = policy.connect(textHost(current), checkpoint);
  try {
    const status = await submitText('Synthetic record');
    if (status !== 'stored') return status;
    const ok = await client.read(bytes => { display(decodeText(bytes)); });
    return ok ? 'delivered' : 'stored';
  } finally { client.dispose(); }
}
```

| Application input | Single create call | Inside the read callback |
| --- | --- | --- |
| Unicode text | `submitText('€')` | `decodeText(bytes)` |
| Compact serialized JSON | `submitJson('{"cents":125}')` | Validate the unknown value from `decodeJson(bytes)` against your schema |
| Binary | `submitBytes(Uint8Array.of(0,255))` | Use the borrowed bytes synchronously |

The byte fixture accepts 1–200 bytes so even a decimal array of maximum byte values fits the existing bounded response pipe. Caller-owned input remains the caller's responsibility. Text uses strict UTF-8. Serialized JSON must match its JavaScript parse/stringify result exactly, with safe integers only. Duplicate keys, unpaired surrogates and alternate whitespace are rejected. Supply decimal quantities as validated strings when needed. The host chooses the application schema independently. PQ-29 binds each fixture format to its own record purpose. Do not mix the cents endpoint mode with byte mode or infer the format from content. The native example encrypts the submitted bytes with the same synthetic provider and the same ephemeral lifetime as PQ-26.

### Format-specific authorization · PQ-29

Use the matching adapter with the trusted host checkpoint. The host fixes the format before starting the process. The private fixture assigns purpose 3 to centsHost, 4 to textHost, 5 to jsonHost and 6 to bytesHost. Each has a separate synthetic scope. The native record library already authenticates purpose as part of its context. No new cryptographic format is introduced.

Both browser requests include X-Trial-Format. The Go peer checks the single header against its configured mode before forwarding. The header grants no authority. The TypeScript reader also checks the returned representation against its expected format and grant. This prevents accidental cross-format delivery in the trial. A caller can still mislabel bytes on input or reinterpret them after release. Enforce application schema and business rules at the trusted host before accepting real data.

Run the PQ-28 commands plus the PQ-23 records check. The build tests all sixteen native purpose combinations using identical plaintext. Each browser trial rejects a wrong-format write and read before consuming the correct permissions.

### Lost write acknowledgments · PQ-30

From this directory run `sh build.sh`, `node receipt-test.mjs` and, with temporary trust authorized, `sh browser-tls/check.sh --loss`. The latter closes the HTTPS connection after Rust stores the encrypted JSON example and before Firefox receives HTTP 201.

```ts
import {newOperation, submitJson, receipt} from './dist/records.js';

const operation = newOperation();
const result = await submitJson('{"cents":125}', undefined, operation);
const outcome = result === 'indeterminate' ? await receipt('json', operation) : result;
```

Generate and retain one fresh identifier per submission before calling the adapter. The optional second argument is an AbortSignal. Omitting the third argument generates an identifier internally that the caller cannot later use for reconciliation. Never reuse an identifier even with identical content. It identifies an operation and grants no access. Keep it out of logs. Use the same format and authorized session when checking a receipt.

The host checks a separate lookup permission and the native example uses the existing Tracked and Journal interfaces. The receipt and encrypted row share one slot, backed by SQLite in the PQ-31 browser trial. Lookup returns a historical result without resubmitting data or decrypting a record. Missing, denied, expired and malformed evidence leaves the result indeterminate. Never infer that a write failed or automatically submit again. PQ-31 extends the lookup beyond the native process lifetime.

### Receipt lookup after native exit · PQ-31

Run `sh build.sh` and `node journal-test.mjs` here. The test stops the Rust writer after storage, queries from a new Rust process and verifies byte-for-byte unchanged database contents after lookup. Duplicate creation with a new operation in the same scope and operation reuse across scopes must fail. The browser commands --records, --formats and --loss now also check a denied lookup followed by a separately authorized lookup after the original Rust process exits.

The test host owns a separate disposable SQLite file per synthetic principal. The private Node child stores the operation, fixed context, wrapped data key, nonce and ciphertext together in a single insert. The read-only lookup matches both operation and complete context before returning a historical result. No provider is constructed on that path. The file is removed with the temporary trial directory.

This assumes an intact database, trusted path, host mapping and local processes. File deletion, replacement, stale restoration, power loss and host session recovery are outside this test. Never initialize a replacement database to resolve a lost acknowledgment. The wrapping secret exists only in the original provider process. An authorized receipt confirms a past write and cannot restore plaintext or establish current record availability.

### Journal restore checks · PQ-32

Run `sh build.sh` and `node journal-test.mjs` here. The harness explicitly initializes two new SQLite files with one enrollment identity. The Rust host passes the data path and inherits QS_TRIAL_REFERENCE from the fixture launcher. Neither path comes from browser input. Both files hold the same encrypted columns and receipt metadata. Protect the reference as carefully as the primary. Keep it current outside any restore set. The test uses separate files in the same disposable directory to model a single-file restore.

The storage child checks file identity, enrollment and equality of all committed columns in a transaction. Creation uses an attached database transaction with FULL synchronization and rollback journals. Lookup opens read-only. Missing or divergent evidence yields unknown. The live Rust process checks the journal again before decryption. Restore only with writers stopped and trusted paths and schemas. Never initialize new files as a fallback. The test covers a stale primary, changed ciphertext, missing files, identical file paths, failure during the second insertion, two competing writers and recovery of a matching copy.

This is a local consistency test. It cannot detect coordinated rollback of both files, malicious schema changes, replacement during an operation or loss of the independent reference. The reference is not an external audit service. The test does not establish power-loss durability or recover the provider key.
