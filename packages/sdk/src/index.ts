import init, { KemKey, encapsulate } from './wasm/quantumshield_web.js';

let ready: Promise<void> | undefined;
function load(bytes?: Uint8Array<ArrayBuffer>): Promise<void> {
  ready ??= init(bytes ? { module_or_path: bytes } : undefined)
    .then(() => undefined)
    .catch(error => { ready = undefined; throw error; });
  return ready;
}

// wasm-bindgen allocates using input.length. Use the actual typed array slots
// and copy into a bounded plain array so overridden properties never reach it.
const typedArray = Object.getPrototypeOf(Uint8Array.prototype);
const brand = Object.getOwnPropertyDescriptor(typedArray, Symbol.toStringTag)!.get!;
const lengthOf = Object.getOwnPropertyDescriptor(typedArray, 'length')!.get!;

function checkedBytes(input: Uint8Array, size: number): Uint8Array {
  if (brand.call(input) !== 'Uint8Array' || lengthOf.call(input) !== size) {
    throw new TypeError(`Expected ${size} bytes`);
  }
  const bytes = new Uint8Array(size);
  bytes.set(input);
  return bytes;
}

type Use<T, R> = (value: T) => R | PromiseLike<R>;

export interface Encapsulation {
  ciphertext: Uint8Array;
  sharedSecret: Uint8Array;
}

/** No private-key export. Dispose the key explicitly after use. */
export interface KemKeyPair {
  publicKey(): Uint8Array;
  /** Same-length invalid ciphertexts return an implicit rejection secret. */
  decapsulate(ciphertext: Uint8Array): Uint8Array;
  /** The borrowed secret is cleared when the callback settles. Never transfer its buffer. */
  withDecapsulation<R>(ciphertext: Uint8Array, use: Use<Uint8Array, R>): Promise<R>;
  dispose(): void;
}

function generateKeyPair(): KemKeyPair {
  let key: KemKey | undefined = new KemKey();
  function active(): KemKey {
    if (!key) throw new Error('Key disposed');
    return key;
  }
  function decapsulate(ciphertext: Uint8Array) {
    return active().decapsulate(checkedBytes(ciphertext, 1088));
  }
  return {
    publicKey: () => active().publicKey(),
    decapsulate,
    async withDecapsulation(ciphertext, use) {
      const secret = decapsulate(ciphertext);
      try {
        return await use(secret);
      } finally {
        Uint8Array.prototype.fill.call(secret, 0);
      }
    },
    dispose() {
      key?.free();
      key = undefined;
    }
  };
}

function encapsulate768(publicKey: Uint8Array): Encapsulation {
  const result = encapsulate(checkedBytes(publicKey, 1184));
  try {
    return { ciphertext: result.ciphertext(), sharedSecret: result.secret() };
  } finally {
    result.free();
  }
}

/** Disposes the generated key when the callback settles, including on failure. */
async function withKeyPair<R>(use: Use<KemKeyPair, R>): Promise<R> {
  const key = generateKeyPair();
  const dispose = key.dispose;
  try {
    return await use(key);
  } finally {
    dispose();
  }
}

/** Clears the borrowed secret when the callback settles. Never transfer its buffer. */
async function withEncapsulation<R>(publicKey: Uint8Array, use: Use<Encapsulation, R>): Promise<R> {
  const result = encapsulate768(publicKey);
  const secret = result.sharedSecret;
  try {
    return await use(result);
  } finally {
    Uint8Array.prototype.fill.call(secret, 0);
  }
}

/** Experimental raw ML-KEM-768. Authenticate the recipient separately.
 * The first initialization selects the trusted WASM module for this realm.
 * Clear returned shared secrets as soon as possible.
 */
export async function initializeKem(bytes?: Uint8Array<ArrayBuffer>) {
  await load(bytes);
  return Object.freeze({ generateKeyPair, encapsulate: encapsulate768, withKeyPair, withEncapsulation });
}
