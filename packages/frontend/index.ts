// Private Web Crypto profile. Keep enterprise authorization and JWE keys separate.
export { records, type AuthenticatedTransport, type Request } from '../../enterprise/web/client.js';

export const maxBytes = 1_048_576;
const arrays = Object.getPrototypeOf(Uint8Array.prototype);
const brand = Object.getOwnPropertyDescriptor(arrays, Symbol.toStringTag)!.get!;
const lengthOf = Object.getOwnPropertyDescriptor(arrays, 'length')!.get!;
const encoder = new TextEncoder();
const rsa = {name: 'RSA-OAEP', hash: 'SHA-256'};
const modulusLength = 3072;
const aes = {name: 'AES-GCM', length: 256};

function encode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

function decode(value: string, size?: number): Uint8Array<ArrayBuffer> {
  if (!/^[A-Za-z0-9_-]*$/.test(value)) throw new Error('Invalid encoding');
  const bytes = Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
  if ((size !== undefined && bytes.length !== size) || encode(bytes) !== value) throw new Error('Invalid encoding');
  return bytes;
}

// RFC 7516 compact serialization. Only this exact protected header is accepted.
const header = encode(encoder.encode('{"alg":"RSA-OAEP-256","enc":"A256GCM"}'));
const additionalData = encoder.encode(header);

function validate(key: CryptoKey, type: 'public' | 'private') {
  const alg = key.algorithm as RsaHashedKeyAlgorithm;
  if (key.type !== type || alg.name !== rsa.name || alg.hash.name !== rsa.hash ||
      alg.modulusLength !== modulusLength || (type === 'private' && key.extractable) ||
      !key.usages.includes(type === 'public' ? 'wrapKey' : 'unwrapKey')) {
    throw new TypeError('Expected a QuantumShield recipient key');
  }
}

export async function generateRecipient(): Promise<CryptoKeyPair> {
  return crypto.subtle.generateKey({...rsa, modulusLength, publicExponent: new Uint8Array([1, 0, 1])},
    false, ['wrapKey', 'unwrapKey']);
}

export async function exportPublicKey(key: CryptoKey): Promise<string> {
  validate(key, 'public');
  return encode(new Uint8Array(await crypto.subtle.exportKey('spki', key)));
}

export async function importPublicKey(spki: string): Promise<CryptoKey> {
  if (typeof spki !== 'string' || spki.length > 1024) throw new TypeError('Invalid public key');
  const key = await crypto.subtle.importKey('spki', decode(spki), rsa, true, ['wrapKey']);
  validate(key, 'public');
  return key;
}

export function sender(publicKey: CryptoKey) {
  validate(publicKey, 'public');
  async function encryptBytes(input: Uint8Array): Promise<string> {
    if (brand.call(input) !== 'Uint8Array' || lengthOf.call(input) > maxBytes) throw new RangeError('Expected at most 1 MiB');
    const bytes = new Uint8Array(input);
    try {
      const cek = await crypto.subtle.generateKey(aes, true, ['encrypt']);
      const wrapped = await crypto.subtle.wrapKey('raw', cek, publicKey, rsa);
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const body = new Uint8Array(await crypto.subtle.encrypt({...aes, iv, additionalData}, cek, bytes));
      return [header, encode(new Uint8Array(wrapped)), encode(iv), encode(body.subarray(0, -16)),
        encode(body.subarray(-16))].join('.');
    } finally {
      bytes.fill(0);
    }
  }
  async function encrypt(text: string) {
    if (typeof text !== 'string' || text.length > maxBytes || /[\uD800-\uDFFF]/u.test(text)) {
      throw new TypeError('Expected bounded Unicode text');
    }
    const bytes = encoder.encode(text);
    try { return await encryptBytes(bytes); } finally { bytes.fill(0); }
  }
  async function encryptJSON(value: unknown) {
    return encrypt(JSON.stringify(value));
  }
  return Object.freeze({encrypt, encryptJSON, encryptBytes});
}

export function recipient(privateKey: CryptoKey) {
  validate(privateKey, 'private');
  async function decryptBytes(token: string): Promise<Uint8Array<ArrayBuffer>> {
    try {
      if (typeof token !== 'string' || token.length > 1_400_000) throw new Error();
      const parts = token.split('.', 6);
      if (parts.length !== 5 || parts[0] !== header || parts[1]!.length !== 512 ||
          parts[2]!.length !== 16 || parts[4]!.length !== 22) throw new Error();
      const iv = decode(parts[2]!, 12);
      const encrypted = decode(parts[3]!);
      if (encrypted.length > maxBytes) throw new Error();
      const body = new Uint8Array(encrypted.length + 16);
      body.set(encrypted);
      body.set(decode(parts[4]!, 16), encrypted.length);
      const cek = await crypto.subtle.unwrapKey('raw', decode(parts[1]!, 384), privateKey, rsa,
        aes, false, ['decrypt']);
      if ((cek.algorithm as AesKeyAlgorithm).length !== 256) throw new Error();
      return new Uint8Array(await crypto.subtle.decrypt({...aes, iv, additionalData}, cek, body));
    } catch {
      throw new Error('Cannot decrypt');
    }
  }
  async function decrypt(token: string) {
    const bytes = await decryptBytes(token);
    try { return new TextDecoder('utf-8', {fatal:true, ignoreBOM:true}).decode(bytes); }
    finally { bytes.fill(0); }
  }
  async function decryptJSON(token: string): Promise<unknown> {
    return JSON.parse(await decrypt(token));
  }
  return Object.freeze({decrypt, decryptJSON, decryptBytes});
}

/** Explicit enrollment or lookup. Never overwrite or silently regenerate a lost key. */
export async function deviceKeys(slot: string, mode: 'create' | 'load'): Promise<CryptoKeyPair> {
  if (typeof slot !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(slot) ||
      (mode !== 'create' && mode !== 'load')) throw new TypeError('Invalid key slot or mode');
  const fresh = mode === 'create' ? await generateRecipient() : undefined;
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open('quantumshield-frontend-v1', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('recipients');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => resolve(open.result);
  });
  try {
    const pair = await new Promise<CryptoKeyPair>((resolve, reject) => {
      const tx = db.transaction('recipients', fresh ? 'readwrite' : 'readonly');
      const store = tx.objectStore('recipients');
      const request = fresh ? store.add(fresh, slot) : store.get(slot);
      tx.onabort = () => reject(tx.error ?? new Error('Key storage failed'));
      tx.oncomplete = () => resolve(fresh ?? request.result);
    });
    if (!pair) throw new Error('Missing device key');
    validate(pair.publicKey, 'public');
    validate(pair.privateKey, 'private');
    return pair;
  } finally { db.close(); }
}
