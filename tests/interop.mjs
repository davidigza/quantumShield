import { createPublicKey, encapsulate, decapsulate, generateKeyPairSync, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';
import { initializeKem } from '../packages/sdk/dist/index.js';
import { check, lifecycle } from './check.mjs';

import initVectors, { run_vectors } from '../target/acvp-web/quantumshield_acvp.js';

await initVectors({module_or_path:readFileSync('target/acvp-web/quantumshield_acvp_bg.wasm')});
run_vectors();
console.log('WASM ACVP 80 cases OK');

const wasm = readFileSync('packages/sdk/dist/wasm/quantumshield_web_bg.wasm');
const vectors = readFileSync('test-vectors/ml-kem-768.txt','utf8').split('\n')
  .filter(line => line.startsWith('encapsulationKeyCheck '))
  .map(line => {
    const [, , bytes, valid] = line.split(' ');
    return [[...Buffer.from(bytes,'hex')],valid === 'true'];
  });
assert.equal(vectors.length,10);

async function exchangeWithNative(peer) {
  // Native sends a public key followed by a ciphertext. Only ephemeral test
  // secrets travel through the local test driver, never through an HTTP endpoint.
  const child = spawn('cargo',['run','--locked','--quiet','-p','quantumshield-core','--example','interop'],
    { stdio:['pipe','pipe','inherit'],timeout:60000 });
  const result = once(child,'close');
  const stream = child.stdout[Symbol.asyncIterator]();
  async function read(size) {
    const buffer = Buffer.alloc(size);
    for (let offset=0; offset<size;) {
      const {value,done} = await stream.next();
      if (done || value.length > size-offset) throw Error('Invalid peer response');
      value.copy(buffer,offset);
      offset += value.length;
    }
    return buffer;
  }
  try {
    const pk = await read(1184);
    const publicKey = Buffer.from(await peer.publicKey());
    assert.equal(publicKey.length,1184);
    child.stdin.write(publicKey);
    const ct = await read(1088);
    const [reply, sent] = await peer.seal(pk);
    const received = await peer.open(ct);
    assert.equal(reply.length,1088);
    assert.equal(received.length,32);
    assert.equal(sent.length,32);
    child.stdin.end(Buffer.concat([Buffer.from(reply),Buffer.from(received),Buffer.from(sent)]));
    assert.equal((await result)[0],0);
  } finally { child.kill(); }
}

function openSslPeer() {
  // Reuse the SPKI prefix emitted by the independent provider for this algorithm.
  const pair = generateKeyPairSync('ml-kem-768');
  const der = pair.publicKey.export({format:'der',type:'spki'});
  return {
    publicKey: () => der.subarray(-1184),
    open: ct => decapsulate(pair.privateKey,Buffer.from(ct)),
    seal: pk => {
      const peerKey = createPublicKey({ format:'der', type:'spki',
        key: Buffer.concat([der.subarray(0,-1184),Buffer.from(pk)]) });
      const { ciphertext, sharedKey } = encapsulate(peerKey);
      return [ciphertext,sharedKey];
    }
  };
}

async function exchange(peer) {
  await exchangeWithNative(peer);
  const openssl = openSslPeer();
  const [ciphertext, sharedKey] = openssl.seal(await peer.publicKey());
  assert(timingSafeEqual(Buffer.from(await peer.open(ciphertext)),sharedKey));
  const [reply, secret] = await peer.seal(openssl.publicKey());
  assert(timingSafeEqual(openssl.open(reply),Buffer.from(secret)));
}

await exchangeWithNative(openSslPeer());
console.log('Native Rust and Node OpenSSL bidirectional ML-KEM-768 OK');

await assert.rejects(initializeKem(new Uint8Array([0,1,2])), WebAssembly.CompileError);
const [kem] = await Promise.all([initializeKem(wasm), initializeKem(wasm)]);
check(kem,vectors);
await lifecycle(kem);
const key = kem.generateKeyPair();
await exchange({
  publicKey: () => key.publicKey(),
  open: ct => key.decapsulate(ct),
  seal: pk => {
    const result = kem.encapsulate(pk);
    return [result.ciphertext,result.sharedSecret];
  }
});
const pk = key.publicKey();
key.dispose();
const cryptoDescriptor = Object.getOwnPropertyDescriptor(globalThis,'crypto');
try {
  Object.defineProperty(globalThis,'crypto',{value:undefined,configurable:true});
  assert.throws(() => kem.generateKeyPair(), /Entropy unavailable/);
  assert.throws(() => kem.encapsulate(pk), /Entropy unavailable/);
} finally { Object.defineProperty(globalThis,'crypto',cryptoDescriptor); }
check(kem,vectors);
console.log('Node',process.version,'OpenSSL',process.versions.openssl,'OK');

async function browserTest(engine,url) {
  const options = {};
  if (engine === firefox && process.platform === 'darwin') {
    // Limit Firefox's macOS application support directories to the test workspace.
    const home = process.cwd()+'/target/browser-home';
    mkdirSync(home+'/Library/Application Support/Firefox/Profiles',{recursive:true});
    mkdirSync(home+'/Library/Caches/Firefox',{recursive:true});
    options.env = {...process.env, HOME:home, CFFIXED_USER_HOME:home};
  }
  const browser = await engine.launchPersistentContext('',options);
  try {
    const page = await browser.newPage();
    await page.goto(url);
    await page.evaluate(async vectors => {
      const acvp = await import('/quantumshield_acvp.js');
      await acvp.default();
      acvp.run_vectors();
      const {initializeKem} = await import('/index.js');
      const {check,lifecycle} = await import('/check.mjs');
      globalThis.kem = await initializeKem();
      check(kem,vectors);
      await lifecycle(kem);
      async function exchangeWithWorker() {
        const worker = new Worker('/worker.mjs',{type:'module'});
        async function send(message, bytes) {
          let timer;
          try {
            return await new Promise((resolve,reject) => {
              timer = setTimeout(() => reject(Error('Worker timeout')),15000);
              worker.onerror = event => reject(Error(event.message));
              worker.onmessageerror = () => reject(Error('Worker message failed'));
              worker.onmessage = ({data}) => data.error ? reject(Error(data.error)) : resolve(data);
              worker.postMessage(message,[bytes.buffer]);
              if (bytes.byteLength !== 0) reject(Error('Page transfer did not detach'));
            });
          } finally {
            clearTimeout(timer);
          }
        }
        // Compare digests of ephemeral test secrets without moving the secrets.
        async function compare(secret, expected) {
          const actual = new Uint8Array(await crypto.subtle.digest('SHA-256',secret));
          if (expected?.length !== 32 || !actual.every((b,i) => b === expected[i])) {
            throw Error('Worker agreement failed');
          }
        }
        try {
          await kem.withKeyPair(async receiver => {
            const publicKey = receiver.publicKey();
            const peer = await send({vectors, publicKey},publicKey);
            await receiver.withDecapsulation(peer.ciphertext, secret => compare(secret,peer.digest));
            await kem.withEncapsulation(peer.publicKey, async ({ciphertext,sharedSecret}) => {
              const reply = await send({ciphertext},ciphertext);
              await compare(sharedSecret,reply.digest);
            });
          });
        } finally {
          worker.terminate();
        }
      }
      await Promise.all(Array.from({length: 2},exchangeWithWorker));
      globalThis.key = kem.generateKeyPair();
    },vectors);
    await exchange({
      publicKey: () => page.evaluate(() => [...key.publicKey()]),
      open: ct => page.evaluate(c => [...key.decapsulate(Uint8Array.from(c))],[...ct]),
      seal: pk => page.evaluate(p => {
        const r = kem.encapsulate(Uint8Array.from(p));
        return [[...r.ciphertext],[...r.sharedSecret]];
      },[...pk])
    });
    await page.evaluate(() => key.dispose());
    console.log(engine.name(),browser.browser().version(),'ACVP, bidirectional workers, Rust & OpenSSL OK');
  } finally { await browser.close(); }
}

if (process.argv.includes('--browsers')) {
  const files = new Map([['/', '<!doctype html><title>KEM tests</title>']]);
  for (const file of ['check.mjs','worker.mjs']) files.set('/'+file,readFileSync('tests/'+file));
  for (const file of ['index.js','wasm/quantumshield_web.js','wasm/quantumshield_web_bg.wasm'])
    files.set('/'+file,readFileSync('packages/sdk/dist/'+file));
  for (const file of ['quantumshield_acvp.js','quantumshield_acvp_bg.wasm'])
    files.set('/'+file,readFileSync('target/acvp-web/'+file));
  const server = createServer((req,res) => {
    if (!files.has(req.url)) return res.writeHead(404).end();
    const mime = req.url === '/' ? 'text/html' : req.url.endsWith('.wasm') ? 'application/wasm' : 'text/javascript';
    res.setHeader('Content-Type',mime);
    res.end(files.get(req.url));
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  try {
    for (const engine of [chromium,firefox,webkit]) {
      try { await browserTest(engine,'http://127.0.0.1:'+server.address().port); }
      catch (error) { console.error(engine.name(), error); process.exitCode = 1; }
    }
  } finally { server.close(); }
}
