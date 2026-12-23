import assert from 'node:assert/strict';
import {submitText,submitBytes,submitJson,bytesHost,textHost,jsonHost,decodeText,decodeJson} from './dist/records.js';

globalThis.location = new URL('https://managed.invalid/');
const grant = {scope:'12'.repeat(16),sequence:1n,revision:1n};
const host = bytesHost(()=>grant);
const read = async (adapter=host) => (await adapter.receive(grant,new AbortController().signal)).bytes;
let record, format, calls = 0;
globalThis.fetch = async (url,{body,headers}) => {
  calls++;
  if (body) {
    record = Array.from(body);
    format = headers['X-Trial-Format'];
  }
  const reply = body ? '' : JSON.stringify({scope:grant.scope,sequence:'1',revision:'1',record,format});
  return new Response(reply,{status:body?201:200,headers:{'Content-Type':'application/json',
    'Cache-Control':'no-store','Content-Length':String(reply.length)}});
};
for (const v of ['', 'é'.repeat(101), '\ud800']) await assert.rejects(submitText(v));
for (const v of ['{"a":1,"a":2}','1.5','9007199254740993','[1, 2]','"\\ud800"','{"\\udfff":0}']) {
  await assert.rejects(submitJson(v));
}
for (const v of [new Uint8Array(0),new Uint8Array(201),new Uint8Array(new SharedArrayBuffer(1))]) {
  await assert.rejects(submitBytes(v));
}
assert.equal(calls,0);
for (const v of ['é'.repeat(100),'\ufeff🧪\n']) {
  assert.equal(await submitText(v),'stored');
  assert.equal(decodeText(await read(textHost(()=>grant))),v);
}
const input = Uint8Array.of(0,255,1);
assert.equal(await submitBytes(input),'stored');
assert.deepEqual(await read(),input);
assert.throws(()=>decodeText(input));
assert.equal(await submitJson('{"x":[1,true,null]}'),'stored');
assert.deepEqual(decodeJson(await read(jsonHost(()=>grant))),{x:[1,true,null]});
await submitText('1234');
await assert.rejects(read(jsonHost(()=>grant)));
await assert.rejects(read(host));
await submitJson('1234');
await assert.rejects(read(textHost(()=>grant)));
await submitBytes(input);
for (record of [[],[256],[-1],[1.5],['1'],Array(201).fill(1)]) await assert.rejects(read());
console.log('Text, JSON and binary validation passed');
