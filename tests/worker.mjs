import { initializeKem } from './index.js';
import { check, lifecycle } from './check.mjs';

// Test-only equality evidence. Never send a secret or key handle to the page.
async function digest(secret) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256',secret));
}

self.onmessage = async ({ data: {vectors, publicKey: pageKey} }) => {
  try {
    const kem = await initializeKem();
    check(kem, vectors);
    await lifecycle(kem);
    const result = await kem.withKeyPair(async receiver => {
      const publicKey = receiver.publicKey();
      const reply = await kem.withEncapsulation(pageKey, async ({ciphertext, sharedSecret}) => ({
        publicKey, ciphertext, digest: await digest(sharedSecret)
      }));
      const ciphertext = await new Promise((resolve,reject) => {
        self.onmessage = ({ data }) => resolve(data.ciphertext);
        self.onmessageerror = () => reject(Error('Page message failed'));
        postMessage(reply,[publicKey.buffer,reply.ciphertext.buffer]);
        if (publicKey.byteLength || reply.ciphertext.byteLength) {
          reject(Error('Worker transfer did not detach'));
        }
      });
      return receiver.withDecapsulation(ciphertext,digest);
    });
    // Signal completion only after both secret scopes and the private key are closed.
    postMessage({digest:result});
  } catch (error) {
    postMessage({error:error.message});
  } finally {
    self.close();
  }
};
