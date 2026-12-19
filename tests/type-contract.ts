// Compile only, against the installed package in a temporary ESM consumer.
import { initializeKem, type Encapsulation, type KemKeyPair } from '@quantumshield/sdk';
// @ts-expect-error Generated bindings are outside the package exports.
import { KemKey } from '@quantumshield/sdk/dist/wasm/quantumshield_web.js';
// @ts-expect-error The old demo initializer is not a KEM entry point.
import { initialize } from '@quantumshield/sdk';

const kem = await initializeKem(new Uint8Array(0));
declare const key: KemKeyPair;
declare const outgoing: Encapsulation;
const encoded: Uint8Array = key.publicKey();
const pending: Promise<number> = kem.withKeyPair(receiver =>
  receiver.withDecapsulation(outgoing.ciphertext, secret => secret.byteLength));
const borrowed: Promise<boolean> = kem.withEncapsulation(encoded,
  async result => result.sharedSecret.length === 32);

// @ts-expect-error Private key bytes are not public properties.
key.privateKey;
// @ts-expect-error Strings must be decoded by the caller.
kem.encapsulate('encoded');
// @ts-expect-error Raw ArrayBuffers do not specify a byte view.
key.decapsulate(new ArrayBuffer(1088));
// @ts-expect-error Key generation never takes caller-supplied randomness.
kem.generateKeyPair(new Uint8Array(64));
// @ts-expect-error The borrowed secret must be passed to a callback.
key.withDecapsulation(outgoing.ciphertext);
// @ts-expect-error The callback result type must survive asynchronous scopes.
const wrong: Promise<string> = kem.withKeyPair(async () => 1);
