import { createHash, createPublicKey, encapsulate, decapsulate, generateKeyPairSync, timingSafeEqual } from 'node:crypto';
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

// Test-only equality checks. Hash on the endpoint that owns the raw result.
function consumeSecret(bytes) {
  try {
    assert.equal(bytes.length, 32);
    return createHash('sha256').update(bytes).digest();
  } finally { bytes.fill(0); }
}

function digestPeer(peer) {
  return {
    publicKey: peer.publicKey,
    open: async ct => consumeSecret(await peer.open(ct)),
    async seal(pk) {
      const [ct, secret] = await peer.seal(pk);
      return [ct, consumeSecret(secret)];
    }
  };
}

for (const size of [31, 32]) {
  const marker = Buffer.alloc(size, 1);
  if (size === 31) assert.throws(() => consumeSecret(marker));
  else assert.equal(consumeSecret(marker).length, 32);
  assert(marker.every(value => value === 0));
}

// Exercise only public inputs under exclusive ownership. A snapshot is not a lock.
async function sharedInputs(kem) {
  function frame(bytes) {
    const view = new Uint8Array(new SharedArrayBuffer(bytes.length + 2), 1, bytes.length);
    view.set(bytes);
    return view;
  }
  await kem.withKeyPair(async key => {
    const pk = frame(key.publicKey());
    const exchange = kem.withEncapsulation(pk, async ({ciphertext, sharedSecret}) => {
      const ct = frame(ciphertext);
      const opened = key.withDecapsulation(ct, async secret => {
        await Promise.resolve();
        if (secret.length !== 32 || !secret.every((v,i) => v === sharedSecret[i])) {
          throw Error('Shared frame snapshot failed');
        }
      });
      // Only mutate after the scoped call has taken its input copy.
      ct.fill(0);
      await opened;
    });
    pk.fill(0);
    await exchange;
  });
}

async function exchangeWithNative(peer) {
  // Native sends a public key followed by a ciphertext. The response carries
  // the reverse ciphertext and two SHA-256 digests, never the secret bytes.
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
    await nativeResponse(peer, pk, ct, async message => {
      child.stdin.end(message);
      assert.equal((await result)[0],0);
    });
  } finally { child.kill(); }
}

async function nativeResponse(peer, pk, ct, send) {
  const [reply, sent] = await peer.seal(pk);
  let received, message;
  try {
    received = await peer.open(ct);
    assert.equal(reply.length,1088);
    assert.equal(received.length,32);
    assert.equal(sent.length,32);
    message = Buffer.alloc(1088 + 64);
    message.set(reply);
    message.set(received,1088);
    message.set(sent,1120);
    await send(message);
  } finally {
    message?.fill(0);
    received?.fill(0);
    sent.fill(0);
  }
}

// Keep references only to synthetic sentinel buffers for cleanup checks.
for (const stage of ['open', 'length', 'send']) {
  const sent = Buffer.alloc(32, 1);
  const received = Buffer.alloc(stage === 'length' ? 31 : 32, 2);
  const failure = Error('Synthetic peer failure');
  let frame;
  await assert.rejects(nativeResponse({
    seal: () => [Buffer.alloc(1088), sent],
    open: () => {
      if (stage === 'open') throw failure;
      return received;
    }
  }, null, null, async message => {
    frame = message;
    throw failure;
  }), error => stage === 'length' ? error.code === 'ERR_ASSERTION' : error === failure);
  assert(sent.every(byte => byte === 0));
  if (stage !== 'open') assert(received.every(byte => byte === 0));
  if (stage === 'send') assert(frame.every(byte => byte === 0));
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

// Node Web Crypto exercises the raw wire format through a second API on the
// same host. It does not imply browser support for native ML-KEM.
async function webCryptoPeer() {
  const {subtle} = globalThis.crypto;
  const algorithm = 'ML-KEM-768';
  const pair = await subtle.generateKey(algorithm, false, ['encapsulateBits', 'decapsulateBits']);
  assert.equal(pair.privateKey.extractable, false);
  const raw = new Uint8Array(await subtle.exportKey('raw-public', pair.publicKey));
  assert.equal(raw.length, 1184);
  return {
    publicKey: () => raw,
    async open(ciphertext) {
      const secret = await subtle.decapsulateBits(algorithm, pair.privateKey, Uint8Array.from(ciphertext));
      return new Uint8Array(secret);
    },
    async seal(publicKey) {
      const key = await subtle.importKey('raw-public', Uint8Array.from(publicKey), algorithm,
        false, ['encapsulateBits']);
      const {ciphertext, sharedKey} = await subtle.encapsulateBits(algorithm, key);
      return [new Uint8Array(ciphertext), new Uint8Array(sharedKey)];
    }
  };
}

async function oneWay(sender, receiver) {
  const [ciphertext, secret] = await sender.seal(await receiver.publicKey());
  let opened;
  try {
    assert.equal(ciphertext.length, 1088);
    assert.equal(secret.length, 32);
    opened = await receiver.open(ciphertext);
    assert.equal(opened.length, 32);
    assert(timingSafeEqual(opened, secret));
  } finally {
    secret.fill(0);
    opened?.fill(0);
  }
}

async function exchange(peer, browser = false) {
  await exchangeWithNative(browser ? peer : digestPeer(peer));
  for (const reference of [openSslPeer(), await webCryptoPeer()]) {
    const other = browser ? digestPeer(reference) : reference;
    await oneWay(other, peer);
    await oneWay(peer, other);
  }
}

await exchangeWithNative(digestPeer(openSslPeer()));
await exchangeWithNative(digestPeer(await webCryptoPeer()));
console.log('Native Rust with Node OpenSSL and Web Crypto bidirectional ML-KEM-768 OK');

await assert.rejects(initializeKem(new Uint8Array([0,1,2])), WebAssembly.CompileError);
const [kem] = await Promise.all([initializeKem(wasm), initializeKem(wasm)]);
// Fail the first agreement comparison and inspect only cleanup, never secret values.
{
  let outbound, inbound, held;
  assert.throws(() => check({
    generateKeyPair() {
      const pair = kem.generateKeyPair();
      if (held) return pair;
      held = pair;
      return {...pair, decapsulate(ciphertext) {
        inbound = pair.decapsulate(ciphertext);
        inbound[0] ^= 1;
        return inbound;
      }};
    },
    encapsulate(pk) {
      const packet = kem.encapsulate(pk);
      outbound = packet.sharedSecret;
      return packet;
    }
  }, vectors), /KEM invariant failed/);
  assert.throws(() => held.publicKey(), /Key disposed/);
  for (const view of [outbound, inbound]) {
    assert(view.byteLength === 32 && view.every(byte => byte === 0));
  }
}
check(kem,vectors);
await lifecycle(kem);
await sharedInputs(kem);
console.log('Node synchronized shared inputs OK');
const pk = await kem.withKeyPair(async key => {
  await exchange({
    publicKey: () => key.publicKey(),
    open: ct => key.decapsulate(ct),
    seal: pk => {
      const result = kem.encapsulate(pk);
      return [result.ciphertext,result.sharedSecret];
    }
  });
  return key.publicKey();
});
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
    // A separate page avoids inherited high-water marks from interop or vector tests.
    const shared = await browser.newPage();
    try {
      await shared.goto(new URL('/shared', url).href);
      const available = await shared.evaluate(async source => {
        if (!crossOriginIsolated || typeof SharedArrayBuffer !== 'function') return false;
        const {initializeKem} = await import('/index.js');
        const {sharedInputs} = await import(source);
        await sharedInputs(await initializeKem());
        return true;
      }, 'data:text/javascript;base64,' + Buffer.from('export ' + sharedInputs.toString()).toString('base64'));
      if (engine === chromium || engine === firefox) assert(available);
      console.log(engine.name(), 'synchronized shared inputs', available ? 'OK' : 'unsupported');
    } finally { await shared.close(); }
    const isolated = await browser.newPage();
    await isolated.goto(url);
    const sizes = await isolated.evaluate(async () => {
      const {initializeKem} = await import('/index.js');
      const {default: init} = await import('/wasm/quantumshield_web.js');
      const {scopedMemory} = await import('/scoped-memory.mjs');
      const kem = await initializeKem();
      const {memory} = await init();
      return scopedMemory(kem, memory, () => new Promise(resolve => setTimeout(resolve, 0)));
    });
    console.log(engine.name(), 'scoped WASM linear bytes', sizes);
    await isolated.close();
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
    try {
      await exchange({
        publicKey: () => page.evaluate(() => [...key.publicKey()]),
        async open(ct) {
          const bytes = await page.evaluate(c =>
            key.withDecapsulation(Uint8Array.from(c), async secret => {
              if (secret.length !== 32) throw Error('Unexpected shared secret length');
              return [...new Uint8Array(await crypto.subtle.digest('SHA-256', secret))];
            }), [...ct]);
          try { return Uint8Array.from(bytes); } finally { bytes.fill(0); }
        },
        async seal(pk) {
          const [ciphertext, bytes] = await page.evaluate(p =>
            kem.withEncapsulation(Uint8Array.from(p), async result => {
              if (result.sharedSecret.length !== 32) throw Error('Unexpected shared secret length');
              const digest = await crypto.subtle.digest('SHA-256', result.sharedSecret);
              return [[...result.ciphertext], [...new Uint8Array(digest)]];
            }), [...pk]);
          try { return [ciphertext, Uint8Array.from(bytes)]; } finally { bytes.fill(0); }
        }
      }, true);
    } finally {
      await page.evaluate(() => key.dispose());
    }
    console.log(engine.name(),browser.browser().version(),'ACVP, bidirectional workers, Rust, OpenSSL and Node Web Crypto OK');
  } finally { await browser.close(); }
}

if (process.argv.includes('--browsers')) {
  const files = new Map([['/', '<!doctype html><title>KEM tests</title>']]);
  for (const file of ['check.mjs','worker.mjs','scoped-memory.mjs']) files.set('/'+file,readFileSync('tests/'+file));
  for (const file of ['index.js','wasm/quantumshield_web.js','wasm/quantumshield_web_bg.wasm'])
    files.set('/'+file,readFileSync('packages/sdk/dist/'+file));
  for (const file of ['quantumshield_acvp.js','quantumshield_acvp_bg.wasm'])
    files.set('/'+file,readFileSync('target/acvp-web/'+file));
  const server = createServer((req,res) => {
    if (req.url === '/shared') {
      res.writeHead(200, {
        'Content-Type':'text/html',
        'Cross-Origin-Opener-Policy':'same-origin',
        'Cross-Origin-Embedder-Policy':'require-corp'
      });
      return res.end(files.get('/'));
    }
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
