import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { build } from 'vite';
import { chromium, firefox, webkit } from 'playwright';

const wasm = readFileSync('packages/sdk/dist/wasm/quantumshield_web_bg.wasm');
const changed = Buffer.from(wasm);
changed[changed.length - 1] ^= 1;
const cases = [changed, wasm.subarray(1), Buffer.concat([wasm,Buffer.of(1)]), wasm];
const [bundle] = await build({
  configFile:false, logLevel:'error',
  resolve:{alias:{'@quantumshield/sdk':resolve('packages/sdk/dist/index.js')}},
  build:{write:false, lib:{entry:resolve('examples/verified-kem/loader.ts'),formats:['iife'],name:'verified'}},
});
const code = bundle.output.find(asset => asset.type === 'chunk').code;

async function run() {
  const instantiate = WebAssembly.instantiate;
  let calls = 0;
  WebAssembly.instantiate = (...args) => { calls++; return instantiate(...args); };
  try {
    for (const reason of ['WASM integrity failure','Invalid WASM length','Invalid WASM length']) {
      const result = await verified.verifiedKem().then(() => 'accepted', e => e.message);
      if (result !== reason || calls) throw Error('Invalid preflight: ' + result);
    }
    const first = verified.verifiedKem();
    if (first !== verified.verifiedKem()) throw Error('Duplicate initialization');
    const kem = await first;
    await kem.withKeyPair(pair => kem.withEncapsulation(pair.publicKey(), ({ciphertext, sharedSecret}) =>
      pair.withDecapsulation(ciphertext, other => {
        if (other.length !== 32 || !other.every((b,i) => b === sharedSecret[i])) throw Error('Agreement failed');
      })));
    if (calls !== 1) throw Error('Unexpected instantiate count');
    return 'passed';
  } finally { WebAssembly.instantiate = instantiate; }
}

for (const engine of [chromium,firefox,webkit]) {
  const opts = {};
  if (engine === firefox && process.platform === 'darwin') {
    const home = mkdtempSync(resolve(tmpdir(),'qs-loader-'));
    for (const name of ['Application Support/Firefox/Profiles','Caches/Firefox'])
      mkdirSync(home+'/Library/'+name,{recursive:true});
    opts.env = {...process.env,HOME:home,CFFIXED_USER_HOME:home};
  }
  const browser = await engine.launch(opts);
  try {
    const page = await browser.newPage({serviceWorkers:'block'});
    let requests = 0;
    const origin = 'https://loader.invalid';
    await page.context().route('**/*', route => {
      switch (route.request().url()) {
        case origin+'/': return route.fulfill({contentType:'text/html',body:'<!doctype html>'});
        case origin+'/worker.js': return route.fulfill({contentType:'text/javascript',
          body:code+'\n('+run.toString()+')().then(x=>postMessage(x),e=>postMessage(e.message));'});
        case origin+'/kem.wasm': return route.fulfill({contentType:'application/wasm',
          body:cases[requests++ % cases.length],headers:{'cache-control':'no-store'}});
        default: return route.abort();
      }
    });
    await page.goto(origin+'/');
    await page.addScriptTag({content:code});
    assert.equal(await page.evaluate(run),'passed');
    assert.equal(requests,4);
    assert.equal(await page.evaluate(() => new Promise((ok,fail) => {
      const w = new Worker('/worker.js');
      const timer = setTimeout(() => {w.terminate(); fail(Error('Worker timeout'));},25000);
      w.onmessage = e => {clearTimeout(timer); w.terminate(); ok(e.data);};
      w.onerror = e => fail(Error(e.message));
    })),'passed');
    assert.equal(requests,8);
    console.log(engine.name(),browser.version(),'verified page and worker passed');
  } finally { await browser.close(); }
}
