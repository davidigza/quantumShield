import assert from 'node:assert/strict';
import {centsHost,submitCents} from './dist/cents.js';

globalThis.location = new URL('https://managed.invalid/');
const grant = {scope:'12'.repeat(16),sequence:1n,revision:1n};
const host = centsHost(()=>grant);
const read = () => host.receive(grant,new AbortController().signal);
const json = JSON.stringify({scope:grant.scope,sequence:'1',revision:'1',record:{cents:100}});
const reply = (body,status=200,headers={}) => new Response(body,{status,headers:{
  'Content-Length':String(Buffer.byteLength(body)),'Cache-Control':'no-store',
  'Content-Type':'application/json',...headers
}});
let calls = 0, send, borrowed;
globalThis.fetch = async (url,options)=>{
  calls++;
  assert.equal(url.origin,location.origin);
  assert.equal(options.mode,'same-origin');
  assert.equal(options.credentials,'same-origin');
  assert.equal(options.redirect,'error');
  assert.equal(options.method,'POST');
  assert.equal(url.pathname,options.body?'/submit':'/read');
  borrowed = options.body;
  return send(options);
};
for (const n of [-1,1.5,NaN,Infinity,2**32,'5']) await assert.rejects(submitCents(n),RangeError);
assert.equal(calls,0);
for (const n of [0,100,0xffffffff]) {
  send = ({body})=>{
    assert.equal(new DataView(body.buffer).getUint32(0),n);
    return reply('',201);
  };
  assert.equal(await submitCents(n),'stored');
  assert(borrowed.every(b=>b===0));
}
send = ()=>reply('',403);
assert.equal(await submitCents(1),'denied');
for (const failure of [()=>reply('',500),()=>reply('x',201),()=>reply('',201,{'Content-Length':''}),
  ()=>{throw Error('unavailable');}]) {
  send = failure;
  const before = calls;
  assert.equal(await submitCents(42),'indeterminate');
  assert.equal(calls,before+1);
  assert(borrowed.every(b=>b===0));
}
send = ()=>reply(json);
assert.equal(new TextDecoder().decode((await read()).bytes),'{"cents":100}');
for (const bad of [json+' ',json.replace('100','-1'),json.replace('100','4294967296'),
  json.replace('100','0,"cents":100'),json.replace('"1"','"2"'),json.replace(grant.scope,'34'.repeat(16)),
  Buffer.from([255]),'x'.repeat(1024)]) {
  send = ()=>reply(bad);
  await assert.rejects(read());
}
for (const headers of [{'Content-Length':'1'},{'Content-Length':'999'},{'Content-Encoding':'gzip'},
  {'Content-Type':'text/plain'},{'Cache-Control':'public'}]) {
  send = ()=>reply(json,200,headers);
  await assert.rejects(read());
}
location.protocol = 'http:';
const before = calls;
await assert.rejects(read());
assert.equal(await submitCents(1),'indeterminate');
assert.equal(calls,before);
console.log('Typed cents adapter validated bounds, grant, transport and uncertain writes');
