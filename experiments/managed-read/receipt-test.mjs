import assert from 'node:assert/strict';
import {newOperation,receipt} from './dist/records.js';

globalThis.location = new URL('https://managed.invalid/');
const operation = newOperation();
let calls = 0;
let reply;
globalThis.fetch = async (url,options)=>{
  calls++;
  assert.equal(url.pathname,'/receipt');
  assert.equal(options.body,undefined);
  assert.equal(options.headers['X-Trial-Operation'],operation);
  assert.equal(options.headers['X-Trial-Format'],'text');
  return reply;
};
for (const id of ['','0'.repeat(32),'g'.repeat(32),operation+'0']) {
  assert.equal(await receipt('text',id),'indeterminate');
}
assert.equal(calls,0);
for (const [status,id,body,outcome] of [
  [200,operation,'','stored'], [200,'1'.repeat(31),'','indeterminate'],
  [200,operation,'x','indeterminate'], [403,operation,'','indeterminate']
]) {
  reply = new Response(body,{status,headers:{'X-Trial-Operation':id,
    'Content-Length':String(body.length),'Cache-Control':'no-store'}});
  assert.equal(await receipt('text',operation),outcome);
}
assert.equal(calls,4);
console.log('Receipt lookup rejected invalid references, mismatches, unexpected data and denial');
