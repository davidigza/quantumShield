import { initializeKem } from './sdk/index.js';

async function exchange(bytes) {
  const kem = await initializeKem(bytes);
  return kem.withKeyPair(key =>
    kem.withEncapsulation(key.publicKey(), ({ ciphertext, sharedSecret }) =>
      key.withDecapsulation(ciphertext, received =>
        sharedSecret.length === 32 && received.length === 32 &&
        received.every((byte, i) => byte === sharedSecret[i])
      )
    )
  );
}

self.onmessage = ({ data }) => exchange(data).then(result => self.postMessage(result === true), () => self.postMessage(false));
