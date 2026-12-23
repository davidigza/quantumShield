import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createCipheriv, createDecipheriv, createPublicKey, publicEncrypt, randomBytes, generateKeyPairSync, privateDecrypt } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';
import { launch } from '../../enterprise/web/pipe.mjs';

execFileSync('sh', ['packages/frontend/build.sh'], {stdio:'inherit'});
const archive = resolve('target/quantumshield-frontend-0.1.0-experimental.1.tgz');
const files = execFileSync('tar', ['-tzf', archive], {encoding:'utf8'}).trim().split('\n');
assert.deepEqual(files.sort(), ['package/LICENSE','package/README.md','package/package.json',
  'package/dist/packages/frontend/index.js','package/dist/packages/frontend/index.d.ts',
  'package/dist/enterprise/web/client.js','package/dist/enterprise/web/client.d.ts'].sort());
const cwd = mkdtempSync(resolve('target/front-'));
const run = (cmd, ...args) => execFileSync(cmd, args, {cwd, stdio:'inherit'});
writeFileSync(cwd + '/package.json', '{"private":true,"type":"module"}');
run('npm', '--cache', resolve('target/npm-cache'), 'install', '--offline', '--ignore-scripts',
  '--no-audit', '--no-fund', archive);
copyFileSync('packages/frontend/example.mjs', cwd + '/example.mjs');
run(process.execPath, 'example.mjs');
writeFileSync(cwd + '/consumer.ts', `
import * as qs from '@quantumshield/frontend';
export function managed(transport: qs.AuthenticatedTransport) { return qs.records(transport); }
export async function local() {
  const keys = await qs.deviceKeys('demo', 'load');
  const encrypted = await qs.sender(keys.publicKey).encrypt('demo');
  const clear: string = await qs.recipient(keys.privateKey).decrypt(encrypted);
  return clear;
}
`);
run(resolve('node_modules/.bin/tsc'), '--ignoreConfig', '--strict', '--noEmit', '--target', 'ES2022',
  '--module', 'ESNext', '--moduleResolution', 'bundler', 'consumer.ts');
writeFileSync(cwd + '/entry.js', "import * as qs from '@quantumshield/frontend'; globalThis.qs = qs;");
await build({root:cwd, logLevel:'error', build:{lib:{entry:cwd+'/entry.js', formats:['iife'], name:'Test', fileName:()=>'app.js'}}});
const app = readFileSync(cwd+'/dist/app.js','utf8');
const qs = await import(pathToFileURL(cwd+'/node_modules/@quantumshield/frontend/dist/packages/frontend/index.js'));
const pair = await qs.generateRecipient();
const send = qs.sender(pair.publicKey);
const open = qs.recipient(pair.privateKey);
const other = await qs.generateRecipient();
const message = await send.encrypt('test');
await assert.rejects(qs.recipient(other.privateKey).decrypt(message), /Cannot decrypt/);
await assert.rejects(crypto.subtle.exportKey('pkcs8', pair.privateKey));
await assert.rejects(qs.importPublicKey('invalid'));
await assert.rejects(send.encrypt('\ud800'));
await assert.rejects(send.encryptBytes(new Uint8Array(qs.maxBytes+1)));
await assert.rejects(open.decrypt('x'.repeat(1400001)));
for (let i=0; i<5; i++) {
  const parts = message.split('.');
  parts[i] = (parts[i][0] === 'A' ? 'B' : 'A') + parts[i].slice(1);
  await assert.rejects(open.decrypt(parts.join('.')), /Cannot decrypt/);
}
for (const n of [0,1,qs.maxBytes]) {
  const data = new Uint8Array(n).fill(255);
  assert.deepEqual(await open.decryptBytes(await send.encryptBytes(data)), data);
}
assert.equal(await open.decrypt(await send.encrypt('\ufeff€🔐')), '\ufeff€🔐');
const managed = qs.records(async ({action,record}) => ({action,record,status:'Denied'}));
assert.equal((await managed.read('02'.repeat(16))).error, 'Denied');
managed.dispose();
assert.equal((await managed.read('02'.repeat(16))).error, 'Disposed');
console.log('Node, package, TypeScript, Vite and negative tests passed');

// Separate server implementation using node:crypto, without the package serializer.
function backend(spki) {
  const key = createPublicKey({key:Buffer.from(spki,'base64url'), format:'der', type:'spki'});
  const header = Buffer.from(JSON.stringify({alg:'RSA-OAEP-256',enc:'A256GCM'})).toString('base64url');
  const cek = randomBytes(32);
  try {
    const wrapped = publicEncrypt({key, oaepHash:'sha256'},cek);
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm',cek,iv);
    cipher.setAAD(Buffer.from(header));
    const data = Buffer.concat([cipher.update('{"cents":100}'),cipher.final()]);
    return [header,...[wrapped,iv,data,cipher.getAuthTag()].map(b=>b.toString('base64url'))].join('.');
  } finally { cek.fill(0); }
}


const server = generateKeyPairSync('rsa', {modulusLength:3072});
const serverPublic = server.publicKey.export({format:'der',type:'spki'}).toString('base64url');
function receive(token) {
  const [header,wrapped,iv,body,tag] = token.split('.');
  const from = s => Buffer.from(s,'base64url');
  assert.equal(from(header).toString(), '{"alg":"RSA-OAEP-256","enc":"A256GCM"}');
  const cek = privateDecrypt({key:server.privateKey, oaepHash:'sha256'},from(wrapped));
  try {
    const cipher = createDecipheriv('aes-256-gcm',cek,from(iv));
    cipher.setAAD(Buffer.from(header));
    cipher.setAuthTag(from(tag));
    return Buffer.concat([cipher.update(from(body)),cipher.final()]).toString();
  } finally { cek.fill(0); }
}

process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve('target/browsers');
const { chromium, firefox, webkit } = await import('playwright');
for (const engine of [chromium,firefox,webkit]) {
  const browser = await launch(engine);
  try {
    const page = await browser.newPage({serviceWorkers:'block'});
    await page.route('**/*', route => route.request().url() === 'https://frontend.invalid/'
      ? route.fulfill({contentType:'text/html',body:'<!doctype html><title>Synthetic</title>'}) : route.abort());
    await page.goto('https://frontend.invalid/');
    await page.addScriptTag({content:app});
    const publicKey = await page.evaluate(async () => {
      const pair = await qs.deviceKeys('user1_v1','create');
      const text = await qs.sender(pair.publicKey).encrypt('browser');
      if (await qs.recipient(pair.privateKey).decrypt(text) !== 'browser') throw Error('local');
      return qs.exportPublicKey(pair.publicKey);
    });
    const sent = await page.evaluate(async spki => {
      const key = await qs.importPublicKey(spki);
      return qs.sender(key).encrypt('synthetic request');
    }, serverPublic);
    assert.equal(receive(sent), 'synthetic request');
    const envelope = backend(publicKey);
    await page.reload();
    await page.addScriptTag({content:app});
    const result = await page.evaluate(async token => {
      for (const [slot, mode] of [['user1_v1','create'],['missing','load']]) {
        let rejected = false;
        try { await qs.deviceKeys(slot,mode); } catch { rejected = true; }
        if (!rejected) throw Error('slot not protected');
      }
      const keys = await qs.deviceKeys('user1_v1','load');
      return qs.recipient(keys.privateKey).decryptJSON(token);
    }, envelope);
    assert.deepEqual(result, {cents:100});
    console.log(engine.name(),browser.version(),'offline backend delivery after reload passed');
  } finally { await browser.close(); }
}
