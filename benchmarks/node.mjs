import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { initializeKem } from '../packages/sdk/dist/index.js';

const wasm = readFileSync('packages/sdk/dist/wasm/quantumshield_web_bg.wasm');
console.log('bytes', wasm.length, 'gzip', gzipSync(wasm).length);
const start = performance.now();
const kem = await initializeKem(wasm);
console.log('initialize ms', performance.now()-start);

function measure(name, operation) {
  for (let i=0; i<50; i++) operation();
  const samples = Array.from({length:500},() => {
    const t = process.hrtime.bigint();
    operation();
    return Number(process.hrtime.bigint()-t);
  }).sort((a,b) => a-b);
  console.log(name, 'ns p50',samples[249],'p95',samples[474]);
}
const pair = kem.generateKeyPair();
try {
  const pk = pair.publicKey();
  const ct = await kem.withEncapsulation(pk, async ({ciphertext, sharedSecret}) => {
    await pair.withDecapsulation(ciphertext, received => {
      if (received.length !== 32 || !received.every((b,i) => sharedSecret[i] === b)) {
        throw Error('Agreement failed');
      }
    });
    return ciphertext;
  });
  measure('keygen', () => kem.generateKeyPair().dispose());
  measure('parse+encap', () => kem.encapsulate(pk).sharedSecret.fill(0));
  measure('decap', () => pair.decapsulate(ct).fill(0));
} finally {
  pair.dispose();
}
