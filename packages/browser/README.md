# QuantumShield Browser

Experimental local ESM library with TypeScript declarations. Synthetic evaluations only. Requires WebAssembly, Web Crypto and a secure browser context or a compatible Node runtime. No installation hooks or runtime npm dependencies. Both Rust modules are embedded. Initialization checks the WASM digest against the package pin. Authenticate the package separately. An attacker controlling JavaScript could change both.

## Install from a local archive

```sh
npm install --offline --ignore-scripts --no-audit --no-fund ./quantumshield-browser-0.1.0-experimental.1.tgz
```

## Establish a shared secret

```ts
import { QuantumShield } from '@quantumshield/browser';

const kem = await QuantumShield.init();
const sizes = await kem.withKeyPair(recipient =>
  kem.withEncapsulation(recipient.publicKey(), packet =>
    recipient.withDecapsulation(packet.ciphertext, secret => ({
      ciphertext: packet.ciphertext.length,
      secret: secret.length
    }))
  )
);
```

The example runs both roles locally. Use authenticated recipient public keys and an independently reviewed protocol for real applications. Raw ML-KEM-768 does not encrypt messages, identify users or validate ciphertext authenticity. Same-length invalid ciphertexts can yield a different secret through implicit rejection. Never use raw shared secrets directly as application keys.

| Method | Ownership |
| --- | --- |
| QuantumShield.init() | Shared initialization per module instance |
| generateKeyPair() | Fresh in-memory key from platform entropy. Call dispose() in finally |
| key.publicKey() | 1184 public bytes |
| encapsulate(publicKey) | 1088 ciphertext bytes and 32 secret bytes. Clear the secret yourself |
| key.decapsulate(ciphertext) | 32 secret bytes. Clear after use |
| withKeyPair, withEncapsulation, key.withDecapsulation | Scoped alternatives. Borrowed keys are disposed and secret arrays cleared when the callback settles |

Never return, log, detach, transfer or retain borrowed secrets. Copies and runtime memory are outside the cleanup guarantee. Private keys have no export or restore API. A new pair cannot recover a previous secret. Rotate by authenticating the new public key separately and retiring old handles after outstanding work finishes. Page reload loses keys. Use a worker for isolation from UI workloads.

## Separate managed trial

```ts
import { initManaged, newOperation, submitText, receipt, textHost, decodeText } from '@quantumshield/browser/managed';

const policy = await initManaged();
const operation = newOperation();
const result = await submitText('Synthetic record', undefined, operation);
const outcome = result === 'indeterminate' ? await receipt('text', operation) : result;
```

Only run this entry with the matching synthetic HTTPS host. The server authorizes and encrypts the record. Browser WASM checks release policy. Browser TLS negotiation is independent of the ML-KEM API. Never import server keys into the browser. The host supplies current authorization and persistent checkpoints independently of record content.

```ts
import type { Grant, OnlineSession } from '@quantumshield/browser/managed';

async function read(current: () => Grant | null, checkpoint: OnlineSession) {
  const client = policy.connect(textHost(current),checkpoint);
  try {
    let value: string | undefined;
    const ok = await client.read(bytes => { value = decodeText(bytes); });
    return ok ? value : undefined;
  } finally { client.dispose(); }
}
```

Use submitText/textHost, submitJson/jsonHost, submitBytes/bytesHost or submitCents/centsHost with the corresponding server mode. Text is UTF-8. JSON accepts compact serialized text with safe integer numbers. Both and binary data are limited to 1–200 bytes. Cents are unsigned 32-bit integers. The synchronous consumer must not retain borrowed bytes. Decoded strings and objects remain application-owned. Use decodeJson for JSON and validate its schema. Never repeat an uncertain submission. Retain its unique operation ID for an authorized receipt lookup.

The managed trial requires same-origin POST routes /submit, /read and /receipt, host-selected scopes and sessions. The repository includes the test harness and integration guide in experiments/managed-read. A receipt proves historical storage only. The synthetic wrapping key expires on native process exit. No durable key custody, audit guarantee, production release, banking approval or independent assessment.
