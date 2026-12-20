// Run in the same realm as the SDK. Only aggregate lengths leave the test.
function requireCheck(ok, message) {
  if (!ok) throw new Error(message);
}

async function cycle(kem) {
  await kem.withKeyPair(receiver =>
    kem.withEncapsulation(receiver.publicKey(), ({ciphertext, sharedSecret}) =>
      receiver.withDecapsulation(ciphertext, secret => {
        requireCheck(secret.length === 32 && sharedSecret.length === 32 &&
          secret.every((b, i) => sharedSecret[i] === b), 'Scoped agreement failed');
      })));
}

async function concurrentCycle(kem, mode, yieldTask) {
  // Synthetic cancellation rejects the callback without interrupting WASM.
  const reason = mode === 'cancel'
    ? new DOMException('Synthetic cancellation', 'AbortError')
    : new Error('Synthetic callback failure');
  let held, sent, received;
  const pending = kem.withKeyPair(async key => {
    held = key;
    await Promise.resolve();
    return kem.withEncapsulation(key.publicKey(), ({ ciphertext, sharedSecret }) => {
      sent = sharedSecret;
      return key.withDecapsulation(ciphertext, secret => {
        received = secret;
        if (mode === 'throw') throw reason;
        return yieldTask().then(() => {
          requireCheck(key.publicKey().length === 1184, 'Key disposed prematurely');
          requireCheck(sent.some(Boolean) && sent.every((b, i) => received[i] === b),
            'Scoped agreement lost across suspension');
          if (mode === 'cancel') throw reason;
          return true;
        });
      });
    });
  });
  const result = await pending.catch(error => {
    if (error !== reason) throw error;
    return reason;
  });
  requireCheck(result === (mode === 'success' ? true : reason), 'Unexpected callback outcome');
  let disposed = false;
  try { held.publicKey(); } catch (error) { disposed = /Key disposed/.test(error.message); }
  requireCheck(disposed, 'Scoped key remained usable');
  for (const view of [sent, received]) {
    requireCheck(view.byteLength === 32 && view.every(b => b === 0), 'Borrowed secret was not cleared');
  }
}

export async function scopedMemory(kem, memory, yieldTask) {
  const size = () => memory.buffer.byteLength;
  const sequential = 2048, width = 12, batches = 128;
  const modes = ['success', 'throw', 'cancel'];
  const batch = () => Promise.all(Array.from({ length: width }, (_, i) =>
    concurrentCycle(kem, modes[i % modes.length], yieldTask)));

  for (let i = 0; i < 128; ++i) await cycle(kem);
  const start = size();
  for (let i = 0; i < sequential; ++i) await cycle(kem);
  const end = size();
  requireCheck(end === start, 'Repeated exchanges grew WASM memory after warmup');
  for (let i = 0; i < 8; ++i) await batch();
  const concurrentStart = size();
  for (let i = 0; i < batches; ++i) await batch();
  const concurrentEnd = size();
  requireCheck(concurrentEnd === concurrentStart, 'Concurrent exchanges grew WASM memory after warmup');
  return {sequential, start, end, batches, width, concurrentStart, concurrentEnd};
}
