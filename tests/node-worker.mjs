import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { on } from 'node:events';
import { readFile } from 'node:fs/promises';
import { parentPort, workerData as peer } from 'node:worker_threads';
import { initializeKem } from '@quantumshield/sdk';

// Only public keys and ciphertexts cross the direct worker-to-worker channel.
const messages = on(peer,'message',{close:['close']});
async function exchange(bytes,size) {
  assert.equal(bytes.byteLength,size);
  assert.equal(bytes.buffer.byteLength,size);
  peer.postMessage(bytes,[bytes.buffer]);
  assert.equal(bytes.byteLength,0,'Transfer did not detach');
  const {value,done} = await messages.next();
  assert(!done,'Peer closed the channel early');
  const [incoming] = value;
  assert(incoming instanceof Uint8Array && incoming.byteLength === size);
  return incoming;
}

// Test-only equality evidence for the parent. Never post raw secret bytes.
function digest(secret) {
  assert.equal(secret.byteLength,32);
  return createHash('sha256').update(secret).digest('hex');
}

try {
  const url = new URL(import.meta.resolve('@quantumshield/sdk/module.wasm'));
  const kem = await initializeKem(await readFile(url));
  let held, outbound, inbound;
  const report = await kem.withKeyPair(async key => {
    held = key;
    const publicKey = await exchange(key.publicKey(),1184);
    const {ciphertext,sent} = await kem.withEncapsulation(publicKey, result => {
      outbound = result.sharedSecret;
      return {ciphertext:result.ciphertext,sent:digest(outbound)};
    });
    const reply = await exchange(ciphertext,1088);
    const received = await key.withDecapsulation(reply,secret => {
      inbound = secret;
      return digest(secret);
    });
    return {sent,received};
  });
  assert.throws(() => held.publicKey(),/Key disposed/);
  for (const secret of [outbound,inbound]) {
    assert(secret.byteLength === 32 && secret.every(byte => byte === 0),'Secret cleanup failed');
  }
  parentPort.postMessage(report);
} finally {
  peer.close();
  parentPort.close();
}
