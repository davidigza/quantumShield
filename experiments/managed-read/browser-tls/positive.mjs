import {initializeJournal} from '../journal-storage.mjs';
import {authority} from '../authority.mjs';
import {delivery} from './delivery.mjs';
import assert from 'node:assert/strict';
import {spawn, execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp, rm} from 'node:fs/promises';
import {resolve, dirname} from 'node:path';
import {createInterface} from 'node:readline';

process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve('../../target/browsers');
const {firefox} = await import('playwright');
const home = await mkdtemp(resolve('target/qs-firefox-'));
const kind = process.argv[3];
const loss = process.argv[4] === '--loss';
const binary = ['text','json','bytes'].includes(kind);
const records = binary || process.argv[2] === '--records';
const server = spawn('./target/browser-tls',[binary?'--'+kind:records?'--records':'--firefox'],{stdio:['pipe','pipe','inherit','pipe','pipe'],timeout:45000});
const exit = once(server,'close');
try {
  const lines = createInterface({input:server.stdout})[Symbol.asyncIterator]();
  const port = Number((await lines.next()).value);
  assert(Number.isInteger(port) && port > 0 && port <= 65535);
  const origin = 'https://127.0.0.1:'+port+'/';
  const browserHome = resolve("target/browser-home");
  const env = {...process.env,HOME:browserHome,CFFIXED_USER_HOME:browserHome};
  const library = resolve(dirname(firefox.executablePath()),'libnss3.dylib');
  execFileSync('python3',[resolve('browser-tls/profile.py'),library],
    {cwd:home,env,input:(await lines.next()).value});
  const grant = {scope:({text:'4',json:'5',bytes:'6'}[kind]??'0')+'123456789abcdef0123456789abcdef',sequence:1n,revision:1n};
  const assets = new Map([['/dist/records.js','dist/records.js'],['/dist/cents.js','dist/cents.js'],['/dist/client.js','dist/client.js'],
    ['/target/web/policy.js','target/web/policy.js'],['/policy.wasm','target/web/policy_bg.wasm']]);
  const installed = process.env.QS_INSTALLED_BROWSER;
  if (installed) {
    assets.clear();
    for (const name of ['managed','client','policy','records','verify','embedded-policy']) {
      assets.set('/dist/'+name+'.js',resolve(installed,'dist',name+'.js'));
    }
  }
  for (const profile of ['profile','clean']) {
    const context = await firefox.launchPersistentContext(resolve(home,profile),{
      env,ignoreHTTPSErrors:false,serviceWorkers:'block',
      firefoxUserPrefs:{'security.enterprise_roots.enabled':false}
    });
    try {
      await context.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.href === origin || (records && [origin+'read',origin+'submit',origin+'receipt'].includes(url.href))) return route.continue();
        if (records && url.origin+'/' === origin && assets.has(url.pathname)) {
          return route.fulfill({path:resolve(assets.get(url.pathname)),
            contentType:url.pathname.endsWith('.wasm')?'application/wasm':'text/javascript'});
        }
        return route.abort();
      });
      const page = await context.newPage();
      const navigation = page.goto(origin,{timeout:10000});
      if (profile === 'clean') {
        await assert.rejects(navigation,e=>e.name !== 'TimeoutError');
      } else {
        const response = await navigation;
        assert.equal(response.status(),200);
        assert.equal(await response.text(),'QS-22');
        const details = await response.securityDetails();
        assert.equal(details.protocol,'TLS 1.3');
        assert.equal(details.issuer,'QuantumShield temporary loopback CA');
        if (records) {
          // The harness represents a trusted host observing its own navigation.
          // The public ordinal is never accepted from a browser read request.
          const first = await response.headerValue('x-trial-session');
          assert.match(first,/^[1-8]$/);
          const format = kind ?? 'cents';
          const wrong = format==='text'?'json':'text';
          const probe = (credentials,requested=format) => page.evaluate(async ([mode,requested]) => {
            if (document.cookie.includes('__Host-QSTrial')) throw Error('Session visible to script');
            const r = await fetch('/read',{method:'POST',credentials:mode,redirect:'error',headers:{'X-Trial-Format':requested}});
            return [r.status,(await r.arrayBuffer()).byteLength];
          },[credentials,requested]);
          assert.deepEqual(await probe('omit'),[403,0]);
          const store = authority(resolve(home,'trial.db'));
          const mode = binary?'--'+kind:'--submit';
          const journal = resolve(home,'receipts.db');
          const reference = resolve(home,'reference.db');
          initializeJournal(journal,reference);
          const nativeEnv = {...process.env,QS_TRIAL_REFERENCE:reference};
          const native = spawn('target/debug/examples/record',[mode,'--tracked',journal],{env:nativeEnv,timeout:15000});
          const finished = once(native,'close');
          const output = createInterface({input:native.stdout})[Symbol.asyncIterator]();
          const uploads = server.stdio[4][Symbol.asyncIterator]();
          try {
            store.enroll(grant.scope,grant.revision);
            const checkpoint = store.checkpoint(grant.scope);
            let produced = 0;
            const permissions = new Map();
            const serve = async () => {
              const event = (await lines.next()).value;
              assert.match(event,/^read [1-8]$/);
              const active = permissions.get(event);
              const sent = !!active && await store.serveAsync(active,async ()=>{
                produced++;
                native.stdin.end('R');
                const reply = (await output.next()).value;
                assert.equal((await finished)[0],0);
                return Buffer.from(reply);
              }, bytes=>{
                server.stdio[3].write(bytes,()=>bytes.fill(0));
              });
              server.stdio[3].write('\n');
              return sent;
            };
            const denied = async () => {
              assert.deepEqual(await Promise.all([probe('same-origin'),serve()]),[[403,0],false]);
            };
            await denied();
            assert.equal(store.checkpoint(grant.scope).lastSequence,0n);
            const next = await page.goto(origin,{timeout:10000});
            const selected = await next.headerValue('x-trial-session');
            assert.match(selected,/^[1-8]$/);
            assert.notEqual(selected,first);
            assert.equal(await page.evaluate(()=>document.cookie.includes('__Host-QSTrial')),false);
            // A separate one-use create permission, independent of read access.
            const expected = kind==='text' ? '¡Saldo 🏦!\n' : kind==='json' ? '{"cents":42,"tags":["€",null]}' :
              kind==='bytes' ? Array.from({length:200},(_,i)=>i===0?0:255) : await page.evaluate(()=>crypto.getRandomValues(new Uint32Array(1))[0]);
            const submit = (value,size=4,requested=format) => page.evaluate(async ({value,size,requested})=>{
              const body = new Uint8Array(size);
              new DataView(body.buffer).setUint32(0,value);
              try {
                const r = await fetch('/submit',{method:'POST',body,credentials:'same-origin',
                  headers:{'Content-Type':'application/octet-stream','X-Trial-Format':requested,'X-Trial-Operation':'1'.repeat(32)},redirect:'error',mode:'same-origin'});
                return [r.status,(await r.arrayBuffer()).byteLength];
              } finally { body.fill(0); }
            },{value,size,requested});
            const writers = new Set();
            const accept = async () => {
              const event = (await lines.next()).value;
              assert.match(event,/^submit [1-8] [1-9][0-9]{0,2} [0-9a-f]{32}$/);
              const size = Number(event.split(' ')[2]);
              assert(binary ? size <= 200 : size===4);
              const input = Buffer.alloc(size);
              let offset = 0;
              try {
                while (offset < input.length) {
                  const {done,value} = await uploads.next();
                  assert(!done && value.length <= input.length-offset);
                  offset += value.copy(input,offset);
                  value.fill(0);
                }
                if (writers.delete(event.slice(0,8))) {
                  native.stdin.write(Buffer.from(event.split(' ')[3],'hex'));
                  if (binary) native.stdin.write(Uint8Array.of(size));
                  await new Promise((ok,fail)=>native.stdin.write(input,e=>e?fail(e):ok()));
                  assert.equal((await output.next()).value,'stored');
                  server.stdio[3].write(loss?'drop':'stored');
                }
                server.stdio[3].write('\n');
              } finally { input.fill(0); }
            };
            const operation = await page.evaluate(async ()=>(await import('/dist/records.js')).newOperation());
            const attempt = async (value,status,id) => {
              const [reply] = await Promise.all([page.evaluate(async ({value,kind,id})=>{
                const api = await import('/dist/records.js');
                if (kind==='bytes') return api.submitBytes(Uint8Array.from(value),undefined,id);
                if (kind==='text') return api.submitText(value,undefined,id);
                if (kind==='json') return api.submitJson(value,undefined,id);
                return api.submitCents(value,undefined,id);
              },{value,kind,id}),accept()]);
              assert.equal(reply,status===201?(loss?'indeterminate':'stored'):'denied');
            };
            const other = kind==='bytes'?[1]:binary?'0':(expected^1)>>>0;
            await attempt(other,403);
            writers.add('submit '+selected);
            assert.deepEqual(await submit(0,binary?201:5),[400,0]);
            assert.deepEqual(await submit(0x31323334,4,wrong),[400,0]);
            await attempt(expected,201,operation);
            const receipts = new Set([selected]);
            const reconcile = async (id,expectedStatus) => {
              const lookup = async () => {
                const event = (await lines.next()).value;
                assert.match(event,/^receipt [1-8] [0-9a-f]{32}$/);
                const [,session,requested] = event.split(' ');
                if (receipts.has(session)) {
                  let answer;
                  if (native.exitCode === 0) {
                    answer = execFileSync('target/debug/examples/record',[mode,'--lookup',journal],
                      {env:nativeEnv,input:Buffer.from(requested,'hex'),timeout:3000,maxBuffer:1024}).toString().trim();
                  } else {
                    native.stdin.write(Buffer.concat([Buffer.from('Q'),Buffer.from(requested,'hex')]));
                    answer = (await output.next()).value;
                  }
                  assert(['unknown','stored'].includes(answer));
                  if (answer==='stored') server.stdio[3].write('stored');
                }
                server.stdio[3].write('\n');
              };
              const [status] = await Promise.all([page.evaluate(async ({format,id})=>
                (await import('/dist/records.js')).receipt(format,id),{format,id}),lookup()]);
              assert.equal(status,expectedStatus);
            };
            await reconcile(operation,'stored');
            await reconcile(operation==='2'.repeat(32)?'3'.repeat(32):'2'.repeat(32),'indeterminate');
            await attempt(other,403,operation);
            await reconcile(operation,'stored');
            receipts.clear();
            await reconcile(operation,'indeterminate');
            const key = 'read '+selected;
            permissions.set(key,grant);
            assert.deepEqual(await probe('same-origin',wrong),[400,0]);
            assert.equal(store.checkpoint(grant.scope).lastSequence,0n);
            const statuses = [];
            page.on('response',r=>{ if (r.url()===origin+'read') statuses.push(r.status()); });
            const [result,sent] = await Promise.all([page.evaluate(delivery,{grant,checkpoint,expected,kind,installed:!!installed}),
              (async()=>[await serve(),await serve()])()]);
            assert.deepEqual(sent,[true,false]);
            assert.deepEqual(statuses,[200,403]);
            assert.deepEqual(result,{outcomes:[true,false],calls:1,valid:true,wiped:true});
            assert.equal(native.exitCode,0);
            await reconcile(operation,'indeterminate');
            receipts.add(selected);
            await reconcile(operation,'stored');
            // Another session cannot consume a fresh sequence assigned to the first.
            permissions.delete(key);
            permissions.set('read '+first,{...grant,sequence:2n});
            await denied();
            assert.equal(produced,1);
            assert.equal(store.checkpoint(grant.scope).lastSequence,1n);
          } finally { native.kill(); await finished; store.close(); }
        }
        console.log('Firefox',context.browser().version(),details.protocol,details.issuer);
      }
    } finally { await context.close(); }
  }
  server.stdin.end();
  const stats = JSON.parse((await lines.next()).value);
  assert.equal((await exit)[0],0);
  console.log(stats);
  assert.equal(stats.Responses,records?2:1);
  assert.equal(stats.Missing,Number(records));
  assert.equal(stats.Records,Number(records));
  assert.equal(stats.Denied,records?8:0);
  assert.equal(stats.Stored,Number(records && !loss));
  assert.equal(stats.Dropped,Number(loss));
  assert.equal(stats.Receipts,records?3:0);
  assert.equal(stats.Invalid,records?3:0);
  assert.equal(stats.VerifiedGroup,records?19:1);
  assert.equal(stats.Accepted,stats.VerifiedGroup);
  assert(stats.CertificateAlerts > 0);
  assert.equal(stats.Hello,stats.CertificateAlerts + stats.Accepted);
  assert.equal(stats.Hybrid,stats.Hello);
  assert.equal(stats.TLS13,stats.Hello);
} finally {
  server.kill();
  await rm(home,{recursive:true,force:true});
}
