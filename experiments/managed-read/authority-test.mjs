import {authority} from './authority.mjs';
import {fork} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {mkdtempSync} from 'node:fs';
import {once} from 'node:events';
import assert from 'node:assert/strict';

const scope = '12'.repeat(16);
const grant = {scope,sequence:1n,revision:1n};
const sample = () => Uint8Array.of(7);
if (process.send) {
  const store = authority(process.argv[2]);
  if (process.argv[3] === 'exit-after-reserve') {
    store.serve({...grant,sequence:2n},()=>process.exit(17), assert.fail);
    assert.fail('reservation unexpectedly denied');
  }
  process.send('ready');
  process.once('message', () => {
    const ok = store.serve(grant,sample,bytes => bytes.fill(0));
    store.close();
    process.exit(ok ? 0 : 2);
  });
} else {
  const path = mkdtempSync(fileURLToPath(new URL('./target/authority-',import.meta.url)))+'/state.db';
  let store = authority(path);
  store.enroll(scope,1n);
  assert.throws(() => store.enroll(scope,1n));
  store.close();
  const workers = Array.from({length:2}, () => fork(fileURLToPath(import.meta.url),[path],{timeout:10000}));
  const exits = workers.map(child => once(child,'exit'));
  await Promise.all(workers.map(child => once(child,'message')));
  workers.forEach(child => child.send('start'));
  assert.deepEqual((await Promise.all(exits)).map(([code]) => code).sort(),[0,2]);

  store = authority(path);
  const remote = authority(path);
  let dispatches = 0;
  const dispatch = bytes => { dispatches++; bytes.fill(0); };
  assert.equal(store.checkpoint(scope).lastSequence,1n);
  assert(!store.serve(grant,assert.fail,dispatch));
  assert(!store.serve({...grant,scope:'13'.repeat(16)},assert.fail,dispatch));
  const next = {...grant,sequence:2n};
  const interrupted = fork(fileURLToPath(import.meta.url),[path,'exit-after-reserve'],{timeout:10000});
  assert.deepEqual(await once(interrupted,'exit'),[17,null]);
  assert.equal(store.checkpoint(scope).lastSequence,2n);
  assert(!remote.serve(next,assert.fail,dispatch));
  const stale = sample();
  assert(!store.serve({...grant,sequence:3n},()=>{
    assert(remote.advance(scope,2n));
    return stale;
  },dispatch));
  assert.equal(stale[0],0);
  assert(!store.advance(scope,1n));
  const latest = {...grant,sequence:4n,revision:2n};
  assert(!store.serve(latest,()=>{
    assert(remote.serve({...latest,sequence:5n},sample,dispatch));
    return sample();
  },dispatch));
  const revoked = sample();
  assert(!store.serve({...latest,sequence:6n},()=>{
    remote.revoke(scope);
    return revoked;
  },dispatch));
  assert.equal(revoked[0],0);
  assert.equal(store.checkpoint(scope),null);
  assert(!store.serve({...latest,sequence:7n},assert.fail,dispatch));
  assert.throws(()=>store.enroll(scope,1n));
  const other = '34'.repeat(16);
  const max = (1n<<64n)-1n;
  store.enroll(other,max);
  const failed = {scope:other,revision:max,sequence:1n};
  assert.throws(()=>store.serve(failed,()=>{throw Error('producer outage');},dispatch), /outage/);
  assert(!remote.serve(failed,assert.fail,dispatch));
  assert(store.serve({scope:other,revision:max,sequence:max},sample,dispatch));
  assert.equal(remote.checkpoint(other).lastSequence,max);
  assert.equal(remote.checkpoint(other).minimumRevision,max);
  assert.throws(()=>remote.advance(other,max+1n));
  const pending = {scope:'ab'.repeat(16),revision:1n,sequence:1n};
  store.enroll(pending.scope,1n);
  const bytes = sample();
  const producer = Promise.withResolvers();
  const result = store.serveAsync(pending,()=>producer.promise,assert.fail);
  assert.equal(remote.checkpoint(pending.scope).lastSequence,1n);
  assert(!await remote.serveAsync(pending,assert.fail,assert.fail));
  remote.revoke(pending.scope);
  producer.resolve(bytes);
  assert.equal(await result,false);
  assert.equal(bytes[0],0);
  assert.equal(dispatches,2);
  remote.close();
  store.close();
  console.log('Two-process claim, restart, outage, revision, supersession, revocation and u64 checks passed');
}
