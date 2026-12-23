// Run from the repository root with the installed package directory, not source.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash, createPublicKey, decapsulate, encapsulate, generateKeyPairSync, timingSafeEqual } from 'node:crypto';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { check, lifecycle } from './check.mjs';

const root = process.argv[2];
assert(root && isAbsolute(root), 'Expected absolute installed package directory');
const { QuantumShield } = await import(pathToFileURL(join(root,'dist/index.js')));
const start = performance.now();
const kem = await QuantumShield.init();
const initMs = performance.now() - start;

const vectors = readFileSync('test-vectors/ml-kem-768.txt','utf8').split('\n')
  .filter(line => line.startsWith('encapsulationKeyCheck '))
  .map(line => {
    const [, , bytes, valid] = line.split(' ');
    return [[...Buffer.from(bytes,'hex')],valid === 'true'];
  });
assert.equal(vectors.length,10);
check(kem,vectors);
await lifecycle(kem);

async function native(key) {
  const child = spawn('cargo',['run','--frozen','--quiet','-p','quantumshield-core','--example','interop'],
    {stdio:['pipe','pipe','inherit'],timeout:60000});
  const done = once(child,'close');
  const chunks = child.stdout[Symbol.asyncIterator]();
  async function frame(n) {
    const bytes = Buffer.alloc(n);
    for (let offset=0; offset<n;) {
      const chunk = await chunks.next();
      assert(!chunk.done && chunk.value.length <= n-offset,'Malformed native frame');
      offset += chunk.value.copy(bytes,offset);
    }
    return bytes;
  }
  const reply = Buffer.alloc(1088+64);
  try {
    const pk = await frame(1184);
    child.stdin.write(key.publicKey());
    const ct = await frame(1088);
    await key.withDecapsulation(ct,secret => {
      reply.set(createHash('sha256').update(secret).digest(),1088);
    });
    await kem.withEncapsulation(pk,({ciphertext,sharedSecret})=>{
      reply.set(ciphertext);
      reply.set(createHash('sha256').update(sharedSecret).digest(),1120);
    });
    child.stdin.end(reply);
    assert.equal((await done)[0],0);
  } finally { child.kill(); reply.fill(0); }
}

async function openssl(key) {
  const {publicKey,privateKey} = generateKeyPairSync('ml-kem-768');
  const der = publicKey.export({format:'der',type:'spki'});
  await kem.withEncapsulation(der.subarray(-1184),({ciphertext,sharedSecret})=>{
    const opened = decapsulate(privateKey,ciphertext);
    try { assert(timingSafeEqual(opened,sharedSecret)); }
    finally { opened.fill(0); }
  });
  const receiver = createPublicKey({type:'spki',format:'der',
    key:Buffer.concat([der.subarray(0,-1184),key.publicKey()])});
  const {ciphertext,sharedKey} = encapsulate(receiver);
  try { await key.withDecapsulation(ciphertext,secret=>assert(timingSafeEqual(sharedKey,secret))); }
  finally { sharedKey.fill(0); }
}

await kem.withKeyPair(native);
await kem.withKeyPair(openssl);
console.log('Installed WASM passed validation, lifecycle, Rust and OpenSSL exchanges in both directions');

// Single-thread local synchronous API samples. Exclude initialization, comparison and cleanup.
const samples = {generate:[],encapsulate:[],decapsulate:[]};
for (let i=-20;i<200;i++) {
  const before = performance.now();
  const key = kem.generateKeyPair();
  const generated = performance.now();
  let packet,opened;
  try {
    const pk = key.publicKey();
    const ready = performance.now();
    packet = kem.encapsulate(pk);
    const sealed = performance.now();
    opened = key.decapsulate(packet.ciphertext);
    const end = performance.now();
    assert(timingSafeEqual(packet.sharedSecret,opened));
    if (i>=0) {
      samples.generate.push(generated-before);
      samples.encapsulate.push(sealed-ready);
      samples.decapsulate.push(end-sealed);
    }
  } finally { packet?.sharedSecret.fill(0); opened?.fill(0); key.dispose(); }
}
console.log({node:process.version,openssl:process.versions.openssl,platform:process.platform,
  arch:process.arch,initMs,warmup:20,samples:200});
for (const [operation,times] of Object.entries(samples)) {
  times.sort((a,b)=>a-b);
  console.log(operation,{p50ms:times[99],p95ms:times[189],p99ms:times[197]});
}
