import assert from 'node:assert/strict';
import {authority} from './authority.mjs';
import {boundLoopback} from './loopback.mjs';
import {bindGrant} from './binding.mjs';

const scope = '0123456789abcdef0123456789abcdef';
const enrollment = {tenant:'A',principal:'reader',record:'one',purpose:'view',generation:'1',scope};
const grant = {scope,sequence:1n,revision:1n};
const fp = Array(32).fill('01').join(':');
assert.throws(()=>bindGrant(fp,grant,{...enrollment,scope:'other'},()=>enrollment));
assert.throws(()=>bindGrant('',grant,enrollment,()=>enrollment));

for (const changeDuringRead of [false,true]) {
  const store = authority(':memory:');
  store.enroll(scope,1n);
  let live = enrollment, produced = 0, borrowed;
  const channel = await boundLoopback(()=>{
    produced++;
    if (changeDuringRead) live = {...live,generation:'2'};
    return borrowed = Uint8Array.of(42);
  },store,grant,enrollment,peer=>{
    assert.match(peer,/^[A-F0-9:]{95}$/);
    if (live === undefined) throw Error('Authority unavailable');
    return live;
  });
  try {
    await assert.rejects(channel.otherRead(),/unavailable/);
    assert.equal(channel.rejectedPeers(),1); // Reached HTTP with valid TLS credentials.
    for (const key of Object.keys(enrollment)) {
      live = {...enrollment,[key]:'different'};
      await assert.rejects(channel.fetchBytes(),/unavailable/);
    }
    for (live of [null,undefined]) await assert.rejects(channel.fetchBytes(),/unavailable/);
    assert.equal(store.checkpoint(scope).lastSequence,0n);
    assert.equal(produced,0);
    live = enrollment;
    if (changeDuringRead) {
      await assert.rejects(channel.fetchBytes(),/unavailable/);
      assert.equal(borrowed[0],0);
    } else {
      assert.deepEqual(await channel.fetchBytes(),Uint8Array.of(42));
    }
    live = enrollment;
    await assert.rejects(channel.fetchBytes(),/unavailable/);
    assert.equal(store.checkpoint(scope).lastSequence,1n);
    assert.equal(produced,1);
  } finally { await channel.close(); store.close(); }
}
console.log('Trusted second peer denied, live context and dispatch checks passed');
