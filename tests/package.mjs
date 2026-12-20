import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MessageChannel, Worker } from 'node:worker_threads';
import assert from 'node:assert/strict';
import { build, preview } from 'vite';

mkdirSync('target', { recursive:true });
const cwd = mkdtempSync(resolve('target/sdk-check-'));
const npm = (...args) => execFileSync(process.execPath,[process.env.npm_execpath,...args], {
  cwd, encoding:'utf8', env: { ...process.env, npm_config_cache:resolve('target/npm-cache') }
});
writeFileSync(cwd+'/package.json','{"private":true,"type":"module"}');
const [pack] = JSON.parse(npm('pack',resolve('packages/sdk'),'--json','--offline','--ignore-scripts'));
assert.deepEqual(pack.files.map(f=>f.path).sort(),[
  'LICENSE','dist/index.d.ts','dist/index.js','dist/wasm/quantumshield_web.d.ts',
  'dist/wasm/quantumshield_web.js','dist/wasm/quantumshield_web_bg.wasm',
  'dist/wasm/quantumshield_web_bg.wasm.d.ts','package.json'
]);
const args = process.argv.slice(2);
const candidateDir = args.find(arg => arg.startsWith('--candidate-dir='));
assert(args.every(arg => arg === '--browser' || arg === candidateDir), 'Unknown consumer test option');
if (candidateDir !== undefined) {
  const directory = candidateDir.slice('--candidate-dir='.length);
  assert(directory && args.filter(arg => arg === candidateDir).length === 1, 'Expected one candidate directory');
  const candidate = readFileSync(resolve(directory, pack.filename));
  assert(candidate.equals(readFileSync(resolve(cwd, pack.filename))), 'Consumer archive differs from candidate');
  console.log('Consumer archive matches candidate');
}
npm('install','--offline','--ignore-scripts','--no-audit','--no-fund','./'+pack.filename);
const installedRoot = resolve(cwd, 'node_modules/@quantumshield/sdk');
for (const {path} of pack.files) {
  assert(readFileSync(resolve(installedRoot, path)).equals(readFileSync(resolve('packages/sdk', path))),
    'Installed SDK file differs from build: '+path);
}
assert.deepEqual(readFileSync(installedRoot+'/LICENSE'), readFileSync('LICENSE'));
assert.equal(JSON.parse(readFileSync(installedRoot+'/package.json','utf8')).license, 'Apache-2.0');
writeFileSync(cwd+'/check.mjs',`
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as sdk from '@quantumshield/sdk';
assert.deepEqual(Object.keys(sdk), ['initializeKem']);
for (const path of ['dist/index.js','dist/wasm/quantumshield_web.js','package.json']) {
  await assert.rejects(import('@quantumshield/sdk/'+path), {code:'ERR_PACKAGE_PATH_NOT_EXPORTED'});
}
const bytes = readFileSync(new URL(import.meta.resolve('@quantumshield/sdk/module.wasm')));
const exports = WebAssembly.Module.exports(new WebAssembly.Module(bytes));
assert(!exports.some(e => /recipient|encrypt|decrypt|run_vectors/i.test(e.name)));
const kem = await sdk.initializeKem(bytes);
const pair = kem.generateKeyPair();
try {
  assert.deepEqual(Object.keys(pair).sort(), ['decapsulate','dispose','publicKey','withDecapsulation']);
  const {ciphertext,sharedSecret} = kem.encapsulate(pair.publicKey());
  let secret;
  try {
    secret = pair.decapsulate(ciphertext);
    assert(secret.length === 32 && secret.every((v,i) => v === sharedSecret[i]));
  } finally {
    secret?.fill(0);
    sharedSecret.fill(0);
  }
} finally {
  pair.dispose();
}
`);
execFileSync(process.execPath,['check.mjs'],{cwd,stdio:'inherit'});

// Resolve both worker imports from the isolated tarball installation.
async function checkNodeWorkers() {
  const entry = resolve(cwd,'node-worker.mjs');
  copyFileSync(new URL('./node-worker.mjs',import.meta.url),entry);
  const {port1,port2} = new MessageChannel();
  const workers = [];
  async function run(port) {
    const worker = new Worker(entry,{workerData:port,transferList:[port]});
    workers.push(worker);
    const reports = [];
    worker.on('message',report => reports.push(report));
    const [code] = await once(worker,'exit');
    assert.equal(code,0,'Node worker failed to shut down cleanly');
    assert.equal(reports.length,1);
    const [{sent,received}] = reports;
    assert(/^[a-f0-9]{64}$/.test(sent) && /^[a-f0-9]{64}$/.test(received));
    return {sent,received};
  }
  let timer;
  try {
    const [a,b] = await Promise.race([
      Promise.all([run(port1),run(port2)]),
      new Promise((_,reject) => {
        timer = setTimeout(() => reject(Error('Node worker timeout')),15000);
      })
    ]);
    assert(a.sent !== b.sent && a.sent === b.received && b.sent === a.received,
      'Node worker agreement failed');
  } finally {
    clearTimeout(timer);
    await Promise.all(workers.filter(w => w.threadId !== -1).map(w => w.terminate()));
  }
}
await checkNodeWorkers();
console.log('Node worker_threads bidirectional agreement, disposal and shutdown OK');

copyFileSync(new URL('./consumer-worker.ts',import.meta.url),cwd+'/consumer-worker.ts');
writeFileSync(cwd+'/consumer.ts',`
import { initializeKem } from '@quantumshield/sdk';
const kem = await initializeKem();
const size: number = await kem.withKeyPair(receiver =>
  kem.withEncapsulation(receiver.publicKey(), ({ciphertext, sharedSecret}) =>
    receiver.withDecapsulation(ciphertext, async secret => {
      if (!secret.every((v,i) => sharedSecret[i] === v)) throw Error('Agreement failed');
      return secret.byteLength;
    })));
if (size !== 32) throw Error('Wrong secret length');
const manual = kem.generateKeyPair();
const {ciphertext, sharedSecret} = kem.encapsulate(manual.publicKey());
manual.decapsulate(ciphertext).fill(0);
sharedSecret.fill(0);
manual.dispose();
let held: import('@quantumshield/sdk').KemKeyPair | undefined;
const worker = new Worker(new URL('./consumer-worker.ts', import.meta.url), {type:'module'});
try {
  await kem.withKeyPair(async key => {
    held = key;
    const reply = await new Promise<{ciphertext: Uint8Array, digest: ArrayBuffer, moduleURL: string, moduleHash: ArrayBuffer}>((resolve,reject) => {
      worker.onerror = worker.onmessageerror = () => reject(Error('Worker unavailable'));
      worker.onmessage = ({data}) => data.failed ? reject(Error('Worker failed')) : resolve(data);
      const pk = key.publicKey();
      worker.postMessage(pk, [pk.buffer]);
      if (pk.byteLength) reject(Error('Public key transfer failed'));
    });
    document.body.dataset.workerURL = reply.moduleURL;
    document.body.dataset.workerHash = Array.from(new Uint8Array(reply.moduleHash),
      byte => byte.toString(16).padStart(2,'0')).join('');
    await key.withDecapsulation(reply.ciphertext, async secret => {
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', secret as Uint8Array<ArrayBuffer>));
      const expected = new Uint8Array(reply.digest);
      if (expected.length !== 32 || !digest.every((v,i) => v === expected[i])) throw Error('Worker mismatch');
    });
  });
} finally {
  worker.terminate();
}
function checkDisposal(key?: import('@quantumshield/sdk').KemKeyPair) {
  if (!key) throw Error('Missing scoped key');
  try { key.publicKey(); } catch (error) {
    if (error instanceof Error && error.message.includes('Key disposed')) return;
    throw error;
  }
  throw Error('Retained worker peer key');
}
checkDisposal(held);
document.body.textContent = 'KEM OK';
`);
copyFileSync(new URL('./type-contract.ts',import.meta.url),cwd+'/type-contract.ts');
writeFileSync(cwd+'/tsconfig.json',JSON.stringify({
  compilerOptions:{strict:true,target:'ES2022',module:'NodeNext',noEmit:true},
  files:['consumer.ts','consumer-worker.ts','type-contract.ts']
}));
execFileSync(resolve('node_modules/.bin/tsc'), ['-p','.'],{cwd,stdio:'inherit'});
console.log(pack.filename,pack.size,'bytes, clean install OK');

// Build from the installed tarball under a non-root deployment path. Vite
// must preserve wasm-bindgen's relative asset lookup without a manual URL.
writeFileSync(cwd+'/index.html','<!doctype html><body><script type="module" src="./consumer.ts"></script>');
const config = {root:cwd, base:'/consumer/', worker:{format:'es'}, configFile:false, logLevel:'warn'};
await build(config);
const assets = resolve(cwd,'dist/assets');
const modules = readdirSync(assets).filter(name => name.endsWith('.wasm'));
assert.equal(modules.length,1);
const installed = readFileSync(resolve(cwd,'node_modules/@quantumshield/sdk/dist/wasm/quantumshield_web_bg.wasm'));
assert(readFileSync(resolve(assets,modules[0])).equals(installed), 'WASM asset differs from the installed SDK');
console.log('Vite production build OK',modules[0]);

if (process.argv.includes('--browser')) {
  const { chromium, firefox, webkit } = await import('playwright');
  const server = await preview({...config,preview:{host:'127.0.0.1',port:0}});
  try {
    const url = server.resolvedUrls.local[0];
    const wasmURL = new URL('assets/'+modules[0],url).href;
    for (const engine of [chromium, firefox, webkit]) {
      const options = {};
      if (engine === firefox && process.platform === 'darwin') {
        const home = resolve(cwd, 'browser-home');
        mkdirSync(home+'/Library/Application Support/Firefox/Profiles',{recursive:true});
        mkdirSync(home+'/Library/Caches/Firefox',{recursive:true});
        options.env = {...process.env, HOME:home, CFFIXED_USER_HOME:home};
      }
      let context;
      try {
        context = await engine.launchPersistentContext('',options);
        const page = await context.newPage();
        page.setDefaultTimeout(10000);
        await page.route('**/*', route =>
          route.request().url().startsWith(url) ? route.continue() : route.abort());
        const workers = [];
        page.on('worker', worker => workers.push(worker.url()));
        const [response] = await Promise.all([
          page.waitForResponse(wasmURL),
          page.goto(url),
          page.getByText('KEM OK',{exact:true}).waitFor()
        ]);
        assert.equal(await page.evaluate(() => document.body.dataset.workerURL), wasmURL);
        assert.equal(await page.evaluate(() => document.body.dataset.workerHash),
          createHash('sha256').update(installed).digest('hex'));
        assert.equal(workers.length, 1);
        assert(workers[0].startsWith(new URL('assets/',url).href));
        assert.equal(response.status(),200);
        assert.match(response.headers()['content-type'], /^application\/wasm\b/i);
        assert((await response.body()).equals(installed));
        console.log(engine.name(),context.browser().version(),'Vite page and module worker agreement and WASM delivery OK');
      } catch (error) {
        console.error(engine.name(),error);
        process.exitCode = 1;
      } finally {
        await context?.close();
      }
    }
  } finally {
    await server.close();
  }
}
