import {initializeJournal} from './journal-storage.mjs';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync,renameSync,writeFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {DatabaseSync} from 'node:sqlite';

const home = mkdtempSync(resolve('target/receipt-'));
const path = resolve(home,'journal.db');
const reference = resolve(home,'reference.db');
const env = {...process.env,QS_TRIAL_REFERENCE:reference};
const native = 'target/debug/examples/record';
const id = Buffer.alloc(16,1);
const other = Buffer.alloc(16,2);
const submit = op => Buffer.concat([op,Buffer.from([4]),Buffer.from('1234')]);
function run(mode,action,input) {
  return execFileSync(native,[mode,action,path],{env,input,timeout:3000,maxBuffer:1024}).toString().trim();
}
try {
  initializeJournal(path,reference);
  assert.throws(()=>initializeJournal(path,reference));
  const empty = readFileSync(path);
  const guard = new DatabaseSync(reference);
  guard.exec("CREATE TRIGGER outage BEFORE INSERT ON committed BEGIN SELECT RAISE(ABORT,'outage'); END");
  assert.equal(run('--text','--tracked',submit(id)),'unknown');
  guard.exec('DROP TRIGGER outage');
  guard.close();
  assert.equal(run('--text','--lookup',id),'unknown');
  const writer = spawn(native,['--text','--tracked',path],{env,timeout:5000});
  const exit = once(writer,'close');
  writer.stdin.write(submit(id));
  const [ack] = await once(writer.stdout,'data');
  assert.equal(ack.toString(),'stored\n');
  const originalPath = resolve(home,'original.db');
  renameSync(path,originalPath);
  writeFileSync(path,empty);
  writer.stdin.write(Buffer.concat([Buffer.from('Q'),id]));
  const [unconfirmed] = await once(writer.stdout,'data');
  assert.equal(unconfirmed.toString(),'unknown\n');
  renameSync(originalPath,path);
  writer.kill();
  assert.equal((await exit)[1],'SIGTERM');
  const snapshot = readFileSync(path);
  assert.equal(run('--text','--lookup',id),'stored');
  assert.equal(run('--json','--lookup',id),'unknown');
  assert.equal(run('--text','--lookup',other),'unknown');
  assert.deepEqual(readFileSync(path),snapshot);
  assert.equal(run('--text','--tracked',submit(other)),'conflict');
  assert.equal(run('--json','--tracked',submit(id)),'conflict');
  assert.equal(run('--text','--tracked',submit(id)),'conflict');
  const db = new DatabaseSync(path,{readOnly:true});
  try {
    assert.equal(db.prepare('SELECT count(*) AS n FROM committed').get().n,1);
    assert.equal(db.prepare('SELECT length(ciphertext) AS n FROM committed').get().n,20);
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  } finally { db.close(); }
  const saved = resolve(home,'saved.db');
  const deny = () => {
    assert.equal(run('--text','--lookup',id),'unknown');
    assert.equal(run('--text','--tracked',submit(id)),'unknown');
  };
  renameSync(path,saved);
  deny();
  assert(!existsSync(path));
  writeFileSync(path,empty);
  deny();
  writeFileSync(path,snapshot);
  const divergent = new DatabaseSync(path);
  divergent.exec('UPDATE committed SET ciphertext=zeroblob(length(ciphertext))');
  divergent.close();
  deny();
  writeFileSync(path,snapshot);
  renameSync(reference,resolve(home,'held.db'));
  deny();
  assert(!existsSync(reference));
  renameSync(resolve(home,'held.db'),reference);
  const original = env.QS_TRIAL_REFERENCE;
  env.QS_TRIAL_REFERENCE = path;
  deny();
  env.QS_TRIAL_REFERENCE = original;
  assert.equal(run('--text','--lookup',id),'stored');
  assert.equal(run('--text','--tracked',submit(id)),'conflict');
  // Two independent Rust hosts race for the same fresh record.
  const racePath = resolve(home,'race.db');
  const raceRef = resolve(home,'race-ref.db');
  initializeJournal(racePath,raceRef);
  async function compete(op) {
    const child = spawn(native,['--text','--tracked',racePath],{
      env:{...env,QS_TRIAL_REFERENCE:raceRef},timeout:5000
    });
    const ended = once(child,'close');
    child.stdin.write(submit(op));
    const [ack] = await once(child.stdout,'data');
    const status = ack.toString().trim();
    if (status==='stored') child.kill();
    await ended;
    return status;
  }
  const results = await Promise.all([compete(id),compete(other)]);
  assert.equal(results.filter(s=>s==='stored').length,1);
  for (const [index,input] of [id,other].entries()) {
    const reply = execFileSync(native,['--text','--lookup',racePath],{
      input,env:{...env,QS_TRIAL_REFERENCE:raceRef},timeout:3000
    });
    assert.equal(reply.toString().trim(),results[index]==='stored'?'stored':'unknown');
  }
  console.log('Competing native writers produced one confirmed operation');
  console.log('Missing files, rollback, altered ciphertext and intact restore passed');
  console.log('Writer exit, read-only receipt, scope and operation uniqueness passed');
} finally { rmSync(home,{recursive:true,force:true}); }
