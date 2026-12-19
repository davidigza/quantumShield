import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

mkdirSync('target', { recursive:true });
const cwd = mkdtempSync(resolve('target/sdk-check-'));
const npm = (...args) => execFileSync(process.execPath,[process.env.npm_execpath,...args], {
  cwd, encoding:'utf8', env: { ...process.env, npm_config_cache:resolve('target/npm-cache') }
});
writeFileSync(cwd+'/package.json','{"private":true,"type":"module"}');
const [pack] = JSON.parse(npm('pack',resolve('packages/sdk'),'--json','--offline','--ignore-scripts'));
assert.deepEqual(pack.files.map(f=>f.path).sort(),[
  'dist/index.d.ts','dist/index.js','dist/wasm/quantumshield_web.d.ts',
  'dist/wasm/quantumshield_web.js','dist/wasm/quantumshield_web_bg.wasm',
  'dist/wasm/quantumshield_web_bg.wasm.d.ts','package.json'
]);
npm('install','--offline','--ignore-scripts','--no-audit','--no-fund','./'+pack.filename);
writeFileSync(cwd+'/check.mjs',`
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as sdk from '@quantumshield/sdk';
assert.deepEqual(Object.keys(sdk), ['initializeKem']);
const bytes = readFileSync(new URL(import.meta.resolve('@quantumshield/sdk/module.wasm')));
const exports = WebAssembly.Module.exports(new WebAssembly.Module(bytes));
assert(!exports.some(e => /recipient|encrypt|decrypt|run_vectors/i.test(e.name)));
const kem = await sdk.initializeKem(bytes);
const pair = kem.generateKeyPair();
const r = kem.encapsulate(pair.publicKey());
assert(pair.decapsulate(r.ciphertext).every((v,i)=>v===r.sharedSecret[i]));
pair.dispose();
`);
execFileSync(process.execPath,['check.mjs'],{cwd,stdio:'inherit'});
console.log(pack.filename,pack.size,'bytes, clean install OK');
