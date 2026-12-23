# QuantumShield Frontend

Private ESM package for synthetic evaluations. TypeScript declarations included. No runtime npm dependencies, framework plugin, WASM initialization, global secret, network client or automatic telemetry. The device profile uses classical Web Crypto. The separate ML-KEM SDK is unchanged.

## Start here

| Where did the data come from? | What to initialize |
| --- | --- |
| New local data | Create a device pair once. Load the same slot on subsequent visits. |
| Server encrypted for this device with the profile below | Load the original private key on this origin. Pass the compact JWE string to the corresponding decrypt method. |
| QuantumShield enterprise database | Use records with a host-supplied authenticated transport. The server authorizes and decrypts. The browser never imports the bank master key. |
| Existing AES, RSA, another JWE profile, or an unknown format | Identify the original format, key version, parameters and authorized decryptor. Keep decryption there. If allowed, re-encrypt the result for an enrolled recipient on the trusted server. |
| Missing original key and no recovery copy | Stop. Creating another key, reusing a slot name or having only a public key cannot restore access. |

From the repository root with installed project tools, build the local archive.

```sh
sh packages/frontend/build.sh
```

From a separate application, replace the path with the archive location. This package has no public registry release.

```sh
npm install --offline --ignore-scripts /path/to/quantumShield/target/quantumshield-frontend-0.1.0-experimental.1.tgz
```

Use a secure browser context (HTTPS or localhost) with Web Crypto and IndexedDB. Run browser storage calls on the client after authentication. In React or Next.js use a client event handler, in Vue use a client action, and in Angular use a browser-only service. Never create a key during rendering, server rendering or every mount. The examples below use normal ES modules.

## 1. Enroll this device once

```js
import { deviceKeys, exportPublicKey } from '@quantumshield/frontend';

export async function enroll(slot, register) {
  const keys = await deviceKeys(slot, 'create');
  const publicKey = await exportPublicKey(keys.publicKey);
  await register({ slot, publicKey });
}
```

Supply an opaque per-account, per-device, per-version slot such as `demo02_laptop_v1` and your authenticated registration callback. Use 1–80 letters, digits, underscores or hyphens. Creation uses IndexedDB add, so duplicate enrollment fails. Wait for successful registration before encrypting for this device. If registration fails after local creation, load the same pair and retry registration with its public key. Never send the pair or the private key.

The server must verify the account and device, authorize enrollment and replacement, and bind the public key to the intended recipient. A slot identifies local storage. It grants no permissions. Reject unauthorized replacement and keep key versions in trusted application metadata. Never use a public key submitted by an arbitrary caller to deliver another user's records.

## 2. Encrypt and decrypt locally

```js
import { deviceKeys, sender, recipient } from '@quantumshield/frontend';

const keys = await deviceKeys('demo02_laptop_v1', 'load');
const seal = sender(keys.publicKey);
const open = recipient(keys.privateKey);

const token = await seal.encrypt('Synthetic note');
const text = await open.decrypt(token);

const protectedRecord = await seal.encryptJSON({ cents: 100 });
const record = await open.decryptJSON(protectedRecord);

const protectedBytes = await seal.encryptBytes(Uint8Array.of(0, 255));
const bytes = await open.decryptBytes(protectedBytes);
try {
  // Consume bytes here.
} finally {
  bytes.fill(0);
}
```

For a single session use `await generateRecipient()` instead of deviceKeys. Retain the returned pair for as long as needed. Losing those handles loses access. For persistence, store the compact encrypted string with the appropriate external key version and payload type. Do not store plaintext alongside it.

All encryption methods return a Promise of a compact JWE string. Decryption returns text, parsed JSON of type unknown, or a fresh Uint8Array. Match the method to the agreed payload type. Validate JSON against the application schema before use. JSON.stringify semantics apply, including omitted undefined fields and exceptions for cycles and BigInt. The caller must bound objects before serialization. The plaintext limit is maxBytes (1 MiB) after UTF-8 encoding, including JSON syntax. Empty text and byte arrays are valid. Files and streams are outside this API.

## 3. Backend to browser

The server can run this example in Node 24 with the same package. It receives the registered public key from trusted server state. Authenticate and authorize each delivery before obtaining the synthetic record.

```js
import { importPublicKey, sender } from '@quantumshield/frontend';

export async function protectResponse(registeredPublicKey, authorizedRecord) {
  const key = await importPublicKey(registeredPublicKey);
  return sender(key).encryptJSON(authorizedRecord);
}
```

On the browser, after a reload or sign-in, load the slot associated with the expected record version. Use the original origin and browser profile.

```js
import { deviceKeys, recipient } from '@quantumshield/frontend';

export async function readResponse(expectedSlot, token) {
  const { privateKey } = await deviceKeys(expectedSlot, 'load');
  const value = await recipient(privateKey).decryptJSON(token);
  if (!value || typeof value !== 'object' || !Number.isSafeInteger(value.cents)) {
    throw new Error('Invalid synthetic balance');
  }
  return value.cents;
}
```

For the reverse direction, obtain the server's authenticated, dedicated public key and use importPublicKey and sender on the client. The matching private key remains on the server. An ephemeral Node pair is suitable for a test process only. Production server key custody and recovery are outside this package.

For a runnable single-process example, copy example.mjs from the repository into the consuming application and run `node example.mjs`. The package suite also tests a separate server encoder against real browser consumers after reload.

## 4. Existing enterprise records

```ts
import { records, type AuthenticatedTransport } from '@quantumshield/frontend';

export async function readManaged(transport: AuthenticatedTransport, id: string) {
  const session = records(transport, 30_000);
  try {
    const result = await session.read(id);
    if (!result.ok) throw new Error(result.error);
    return result.value; // { bytes, revision }. The caller clears bytes after use.
  } finally {
    session.dispose();
  }
}
```

Inject your authenticated backend function. This package cannot infer an endpoint, authenticate a bank user, or open raw enterprise database columns. Use one client per session, one pending operation per client, and dispose on logout. The transport must honor the AbortSignal and never retain borrowed data. Use bounded authenticated transport even when the payload is encrypted.

| Session method | Purpose |
| --- | --- |
| read(id) | Return authorized bytes and a decimal revision. |
| write(id, bytes, expected) | Create with null or update with the exact last revision string. |
| writeTracked(id, bytes, expected, operation) | Submit once with a fresh operation ID recorded before dispatch. |
| receipt(id, operation) | Check uncertain writes without replay. |
| dispose() | Cancel locally. A server commit can still have occurred. |

Record and operation IDs use 32 lowercase hexadecimal characters, excluding all zeroes. A failed operation returns an object with ok false and error. Handle Denied, Conflict, Aborted, Unavailable, InvalidInput, InvalidReply, Busy and Disposed. Reconcile Indeterminate with the original tracked operation ID. Never retry a write blindly. See enterprise/web/README.md in the repository for the full request and reply contract. Run `sh enterprise/demo.sh` there for the synthetic Rust host.

## Interoperability and trust

The public key is base64url without padding over DER SubjectPublicKeyInfo. This restricted [JWE compact](https://www.rfc-editor.org/rfc/rfc7516) profile requires exactly the following UTF-8 protected header bytes, including member order and absence of whitespace.

```json
{"alg":"RSA-OAEP-256","enc":"A256GCM"}
```

Use RSA-3072 with SHA-256 for OAEP and MGF1, empty label, and a fresh random AES-256 content key per message. Web Crypto wrapKey requires that transient content key to be extractable. The generated recipient private key is non-extractable. Use a fresh 12-byte IV and 16-byte GCM tag. Additional authenticated data is the ASCII encoded first compact segment. All five segments use unpadded base64url. See [JWA](https://www.rfc-editor.org/rfc/rfc7518) and [Web Crypto](https://www.w3.org/TR/WebCryptoAPI/). Other valid JWE headers are deliberately rejected.

Anyone with the public key can produce a new valid message. This provides no sender identity, freshness, replay prevention, tenant binding or authorization. Verify source, account, purpose, revision and permissions independently via the trusted application. A malicious script on the same origin can use the keys and read plaintext. Non-extractable does not imply hardware custody. IndexedDB is shared by scripts on that origin. Separate browser profiles for mutually untrusted users. Never store private material in frontend configuration, URLs, logs or localStorage.

## Failures, rotation and recovery

- Missing or inaccessible storage, a duplicate slot, or unsupported key cloning rejects deviceKeys. Surface the failure. Never silently create another key. Clearing site data, private browsing exit, changing origin or losing the device may make data unrecoverable.
- On malformed input, a mismatched key or authentication failure, decryptBytes rejects with Cannot decrypt. Text and JSON decoding can also fail. Do not display unauthenticated output, log the token or expose a detailed server decryption error.
- For rotation, explicitly enroll a new version, authorize it, direct new messages to it and retain the old version while old messages still need it. Re-encrypt only through an authorized reader, verify the replacement and plan recovery before retirement. No automatic backup, synchronization, deletion, fallback, migration or escrow is provided.
- On logout dispose managed sessions, release references and clear application state. This does not erase IndexedDB or revoke data already delivered. An enrolled device can still decrypt retained messages. Use managed reads when current server authorization must govern each release.

## Reproduce

Run `node packages/frontend/test.mjs` from the repository root with cached tools and Playwright engines. The suite packs and installs offline, compiles a strict TypeScript consumer, builds with Vite and runs Node and desktop browser tests. No production approval, independent assessment, framework-specific compatibility or physical device coverage is implied.
