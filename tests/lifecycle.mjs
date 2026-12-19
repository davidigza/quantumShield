import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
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

async function concurrentCycle(mode) {
  // Cancellation here means a callback rejecting, without interrupting WASM.
  const reason = mode === 'cancel'
    ? new DOMException('Synthetic cancellation', 'AbortError')
    : new Error('Synthetic callback failure');
  let held, sent, received;
  const pending = kem.withKeyPair(async key => {
    held = key;
    await Promise.resolve(); // Open every key in the batch before resuming.
    return kem.withEncapsulation(key.publicKey(), ({ ciphertext, sharedSecret }) => {
      sent = sharedSecret;
      return key.withDecapsulation(ciphertext, secret => {
        received = secret;
        if (mode === 'throw') throw reason;
        return setImmediate().then(() => {
          // Other scopes can finish while this one is still live.
          assert.equal(key.publicKey().length, 1184);
          assert(sent.some(Boolean) && sent.every((b, i) => received[i] === b));
          if (mode === 'cancel') throw reason;
          return true;
        });
      });
    });
  });
  if (mode === 'success') assert(await pending === true);
  else await assert.rejects(pending, error => error === reason);

  assert.throws(() => held.publicKey(), /Key disposed/);
  for (const view of [sent, received]) {
    assert.equal(view.byteLength, 32);
    assert(view.every(b => b === 0), 'Borrowed secret was not cleared');
  }
}

const modes = ['success', 'throw', 'cancel'];
const width = 12;
const batches = 128;
function batch() {
  return Promise.all(Array.from({ length: width }, (_, i) => concurrentCycle(modes[i % modes.length])));
}
for (let i = 0; i < 8; ++i) await batch();
const concurrentStart = memory.buffer.byteLength;
for (let i = 0; i < batches; ++i) await batch();
const concurrentEnd = memory.buffer.byteLength;
console.log(batches, 'mixed batches of', width, 'WASM linear bytes after warmup and at end',
  concurrentStart, concurrentEnd);
assert.equal(concurrentEnd, concurrentStart, 'Concurrent exchanges grew WASM memory after warmup');
