import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {copyFileSync,mkdtempSync,readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'vite';
import {scenarios} from '../experiments/managed-read/scenarios.mjs';

const cwd = mkdtempSync(resolve('target/browser-consumer-'));
const archive = resolve('dist/quantumshield-browser-0.1.0-experimental.1.tgz');
writeFileSync(cwd+'/package.json','{"private":true,"type":"module"}');
execFileSync('npm',['install','--offline','--ignore-scripts','--no-audit','--no-fund',archive],
  {cwd,env:{...process.env,npm_config_cache:resolve('target/npm-cache')}});
const root = cwd+'/node_modules/@quantumshield/browser';
const dist = root+'/dist';
const load = name=>import(pathToFileURL(dist+'/'+name+'.js'));
const {QuantumShield} = await load('index');
assert.equal(QuantumShield.init(),QuantumShield.init());
await QuantumShield.init();
const {initManaged} = await load('managed');
await scenarios(await initManaged());
for (const name of ['main.ts','index.html','style.css']) copyFileSync('apps/browser-demo/'+name,cwd+'/'+name);
const docs = readFileSync(root+'/README.md','utf8');
writeFileSync(cwd+'/guide.ts',[...docs.matchAll(/```ts\n([\s\S]*?)```/g)].map(m=>m[1]).join('\n'));
execFileSync(resolve('node_modules/.bin/tsc'),['--ignoreConfig','--strict','--noEmit','--target','ES2022',
  '--module','ESNext','--moduleResolution','bundler','main.ts','guide.ts'],{cwd,stdio:'inherit'});
execFileSync(process.execPath,['tests/browser-native.mjs',root],{stdio:'inherit'});
const result = await build({root:cwd,configFile:false,base:'./',build:{write:false,modulePreload:false}});
const assets = (Array.isArray(result)?result:[result]).flatMap(r=>r.output);
const js = assets.filter(a=>a.type==='chunk');
assert.equal(js.length,1);
const css = assets.find(a=>a.fileName.endsWith('.css')).source;
const html = readFileSync(cwd+'/index.html','utf8')
  .replace('<link rel="stylesheet" href="./style.css">',()=>'<style>'+css+'</style>')
  .replace('<script type="module" src="./main.ts"></script>',()=>'<script type="module">'+js[0].code+'</script>');
assert(!html.includes('./main.ts') && !html.includes('./style.css'));
const demo = resolve('dist/quantumshield-demo.html');
if (existsSync(demo)) assert.equal(readFileSync(demo,'utf8')===html,true,'Preserve previous demo');
else writeFileSync(demo,html,{flag:'wx'});
console.log('Installed consumer and offline demo',demo);
for (const name of ['kem','policy']) {
  const damaged = cwd+'/bad-'+name;
  mkdirSync(damaged);
  const {cpSync} = await import('node:fs');
  cpSync(dist,damaged,{recursive:true});
  const file = damaged+'/embedded-'+name+'.js';
  const original = readFileSync(file,'utf8');
  const changed = original.replace('AGFzbQ','BGFzbQ');
  assert(original!==changed);
  writeFileSync(file,changed);
  const api = await import(pathToFileURL(damaged+(name==='kem'?'/index.js':'/managed.js')));
  await assert.rejects(name==='kem'?api.QuantumShield.init():api.initManaged(),/Unexpected QuantumShield WASM/);
}
console.log('Both altered WASM payloads rejected');
if (process.argv.includes('--managed')) {
  for (const mode of ['--formats','--records','--loss']) {
    execFileSync('sh',['experiments/managed-read/browser-tls/check.sh',mode],{
      env:{...process.env,QS_INSTALLED_BROWSER:root},stdio:'inherit'
    });
  }
}
