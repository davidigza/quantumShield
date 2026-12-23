import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { initializePolicy } from './dist/client.js';
import { scenarios } from './scenarios.mjs';
import { authority } from './authority.mjs';
import { boundLoopback } from './loopback.mjs';
import { launch } from '../../enterprise/web/pipe.mjs';

const path = name => fileURLToPath(new URL(name,import.meta.url));
const wasm = readFileSync(path('target/web/policy_bg.wasm'));
const policy = await initializePolicy(wasm);
await scenarios(policy);
console.log('Node WASM policy matrix passed');

let produced = 0;
const grant = {scope:'0123456789abcdef0123456789abcdef',sequence:1n,revision:1n};
const dbPath = mkdtempSync(path('target/tls-')) + '/authority.db';
const store = authority(dbPath);
store.enroll(grant.scope,grant.revision);
const first = store.checkpoint(grant.scope);
const enrollment = Object.freeze({tenant:'01',principal:'reader',record:'02',purpose:'03',
  generation:'1',scope:grant.scope});
const channel = await boundLoopback(() => {
  produced++;
  return execFileSync(path('target/debug/examples/record'),[],{timeout:5000, maxBuffer:1024});
},store,grant,enrollment,()=>enrollment);
try {
  await assert.rejects(channel.otherRead(),/unavailable/);
  assert.equal(channel.rejectedPeers(),1);
  assert.equal(produced,0);
  // Fixed synthetic one-record, one-request fixture. No untrusted routing.
  const host = {
    current: () => grant,
    async receive(_,signal) {
      const bytes = await channel.fetchBytes(signal);
      try {
        const response = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
        return {scope:response.scope,sequence:BigInt(response.sequence),revision:BigInt(response.revision),
          bytes:new TextEncoder().encode(JSON.stringify(response.record))};
      } finally { bytes.fill(0); }
    }
  };
  const client = policy.connect(host,first);
  let balance, borrowed;
  assert(await client.read(bytes => {
    borrowed = bytes;
    balance = JSON.parse(new TextDecoder().decode(bytes)).cents;
  }));
  assert.equal(balance,100);
  assert(borrowed.every(b => b === 0));
  let delivered = false;
  assert.equal(await client.read(()=>{ delivered = true; }),false);
  assert(!delivered);
  assert.equal(produced,1);
  // Another client with a stale checkpoint cannot cause another native read.
  const second = policy.connect(host,first);
  assert.equal(await second.read(()=>{ delivered = true; }),false);
  second.dispose();
  assert(!delivered && produced === 1);
  assert.equal(store.checkpoint(grant.scope).lastSequence,1n);
  channel.revoke();
  grant.sequence++;
  assert.equal(await client.read(()=>{ delivered = true; }),false);
  assert(!delivered && produced === 1);
  client.dispose();
  console.log('Native record, local mutual hybrid TLS and Node WASM delivery passed');
} finally { await channel.close(); store.close(); }

process.env.PLAYWRIGHT_BROWSERS_PATH ??= path('../../target/browsers');
const { chromium,firefox,webkit } = await import('playwright');
for (const engine of [chromium,firefox,webkit]) {
  const browser = await launch(engine);
  try {
    const page = await browser.newPage({serviceWorkers:'block'});
    const origin = 'https://managed.invalid';
    const modules = ['/dist/client.js','/target/web/policy.js','/scenarios.mjs'];
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === '/') return route.fulfill({contentType:'text/html',body:'<!doctype html>'});
      if (url.pathname === '/policy.wasm') return route.fulfill({contentType:'application/wasm',body:wasm});
      if (!modules.includes(url.pathname)) return route.abort();
      return route.fulfill({contentType:'text/javascript',body:readFileSync(path('.'+url.pathname))});
    });
    await page.goto(origin+'/');
    await page.evaluate(async () => {
      const {initializePolicy} = await import('/dist/client.js');
      const {scenarios} = await import('/scenarios.mjs');
      const bytes = new Uint8Array(await (await fetch('/policy.wasm')).arrayBuffer());
      await scenarios(await initializePolicy(bytes));
    });
    console.log(engine.name(),browser.version(),'synthetic WASM policy matrix passed');
  } finally { await browser.close(); }
}
