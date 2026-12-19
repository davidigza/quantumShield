import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initializeKem } from '../packages/sdk/dist/index.js';
import init from '../packages/sdk/dist/wasm/quantumshield_web.js';

// Observe only page counts in the shared test instance. No memory dumps.
const bytes = readFileSync('packages/sdk/dist/wasm/quantumshield_web_bg.wasm');
const kem = await initializeKem(bytes);
const { memory } = await init();
async function cycle() {
  await kem.withKeyPair(receiver =>
    kem.withEncapsulation(receiver.publicKey(), ({ciphertext, sharedSecret}) =>
      receiver.withDecapsulation(ciphertext, secret => {
        assert(secret.every((b,i) => sharedSecret[i] === b));
      })));
}
for (let i=0; i<128; ++i) await cycle();
const start = memory.buffer.byteLength;
for (let i=0; i<2048; ++i) await cycle();
const end = memory.buffer.byteLength;
console.log('2048 scoped exchanges, WASM linear bytes after warmup and at end', start, end);
assert.equal(end, start, 'Repeated exchanges grew WASM memory after warmup');
