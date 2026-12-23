import { initializeKem } from '@quantumshield/sdk';

// Trusted RC3 pin from scripts/reproduce_sdk.py RC3_FILES[WASM_MEMBER].
const size = 53_994;
const expected = 'eb224d07d5fee0a34b0b85f4be13bfc48121849945f26dfaf3ab1e60b2f5975e';

async function load() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch('/kem.wasm', {
      mode: 'same-origin', credentials: 'omit', redirect: 'error', signal: controller.signal,
    });
    if (response.status !== 200 || !response.body ||
        response.headers.get('content-type')?.split(';')[0]?.trim() !== 'application/wasm') {
      throw Error('Unexpected WASM response');
    }
    const reader = response.body.getReader();
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value.length > size - offset) throw Error('Invalid WASM length');
      bytes.set(value, offset);
      offset += value.length;
    }
    if (offset !== size) throw Error('Invalid WASM length');
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    const actual = Array.from(digest, b => b.toString(16).padStart(2, '0')).join('');
    if (actual !== expected) throw Error('WASM integrity failure');
    return initializeKem(bytes);
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}

let ready: ReturnType<typeof load> | undefined;
export function verifiedKem() {
  return ready ??= load().catch(error => {
    ready = undefined;
    throw error;
  });
}
