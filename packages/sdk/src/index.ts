import init, { KemKey, encapsulate } from './wasm/quantumshield_web.js';

let ready: Promise<void> | undefined;
function load(bytes?: Uint8Array<ArrayBuffer>): Promise<void> {
  ready ??= init(bytes ? { module_or_path: bytes } : undefined)
    .then(() => undefined)
    .catch(error => { ready = undefined; throw error; });
  return ready;
}

function check(input: Uint8Array, size: number): void {
  if (!(input instanceof Uint8Array) || input.byteLength !== size) {
    throw new TypeError(`Expected ${size} bytes`);
  }
}

/** No private-key export. Dispose the key explicitly after use. */
export interface KemKeyPair {
  publicKey(): Uint8Array;
  /** Same-length invalid ciphertexts return an implicit rejection secret. */
  decapsulate(ciphertext: Uint8Array): Uint8Array;
  dispose(): void;
}

function generateKeyPair(): KemKeyPair {
  let key: KemKey | undefined = new KemKey();
  function active(): KemKey {
    if (!key) throw new Error('Key disposed');
    return key;
  }
  return {
    publicKey: () => active().publicKey(),
    decapsulate(ciphertext) {
      check(ciphertext, 1088);
      return active().decapsulate(ciphertext);
    },
    dispose() {
      key?.free();
      key = undefined;
    }
  };
}

function encapsulate768(publicKey: Uint8Array) {
  check(publicKey, 1184);
  const result = encapsulate(publicKey);
  try {
    return { ciphertext: result.ciphertext(), sharedSecret: result.secret() };
  } finally {
    result.free();
  }
}

/** Experimental raw ML-KEM-768. Authenticate the recipient separately.
 * The first initialization selects the trusted WASM module for this realm.
 * Clear returned shared secrets as soon as possible.
 */
export async function initializeKem(bytes?: Uint8Array<ArrayBuffer>) {
  await load(bytes);
  return Object.freeze({ generateKeyPair, encapsulate: encapsulate768 });
}
