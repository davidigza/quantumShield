// Offline restore rehearsal. The expected values model independent trusted state.
import {authority,restoreAuthority} from './authority.mjs';
import {mkdtempSync,copyFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const dir = mkdtempSync(fileURLToPath(new URL('./target/recovery-',import.meta.url)));
const path = dir+'/live.db';
const scope = '35'.repeat(16);
const other = '53'.repeat(16);
const max = (1n<<64n)-1n;
const first = {scope,lastSequence:0n,minimumRevision:1n,revoked:false};
let store = authority(path);
store.enroll(scope,1n);
function snapshot(name) {
  store.close();
  const copy = dir+'/'+name+'.db';
  copyFileSync(path,copy);
  store = authority(path);
  return copy;
}

const initial = snapshot('initial');
const grant = {scope,sequence:1n,revision:1n};
assert.throws(()=>store.serve(grant,()=>{throw Error('interrupted');},assert.fail),/interrupted/);
const claimed = {...first,lastSequence:1n};
assert.throws(()=>restoreAuthority(initial,[claimed]), /Recovery mismatch/);
const beforeRevision = snapshot('before-revision');
assert(store.advance(scope,max));
const advanced = {...claimed,minimumRevision:max};
assert.throws(()=>restoreAuthority(beforeRevision,[advanced]), /Recovery mismatch/);
const beforeRevocation = snapshot('before-revocation');
store.revoke(scope);
const tombstone = {...advanced,revoked:true};
assert.throws(()=>restoreAuthority(beforeRevocation,[tombstone]), /Recovery mismatch/);
const missing = snapshot('missing');
store.enroll(other,2n);
const active = {...first,scope:other,minimumRevision:2n};
const complete = snapshot('complete');
store.close();

for (const expected of [null, [], [tombstone,tombstone], [tombstone, {...active,revoked:undefined}]]) {
  assert.throws(()=>restoreAuthority(complete,expected),/recovery authority/);
}
assert.throws(()=>restoreAuthority(missing,[tombstone,active]), /Recovery mismatch/);
assert.throws(()=>restoreAuthority(complete,[active]), /Recovery mismatch/);
assert.throws(()=>restoreAuthority(complete,[tombstone]), /Recovery mismatch/);
const recovered = restoreAuthority(complete,[active,tombstone]);
assert.equal(recovered.checkpoint(scope),null);
assert(!recovered.serve({...grant,sequence:2n,revision:max},assert.fail,assert.fail));
let count = 0;
const allowed = {scope:other,sequence:1n,revision:2n};
assert(recovered.serve(allowed,()=>Uint8Array.of(7),bytes=>{ count++; bytes.fill(0); }));
assert(!recovered.serve(allowed,assert.fail,assert.fail));
assert.equal(count,1);
recovered.close();
console.log('Recovery required exact external scope, reservation, revision and revocation history');
