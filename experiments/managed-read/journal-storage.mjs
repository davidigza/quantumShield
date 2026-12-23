// Fixed, disposable fixtures. Both directories and the SQLite schemas must be
// trusted. The host must preserve the reference outside the restore set.
import {DatabaseSync} from 'node:sqlite';
import {randomBytes} from 'node:crypto';
import {closeSync,lstatSync,openSync} from 'node:fs';

const schema = `
  CREATE TABLE enrollment(slot INTEGER PRIMARY KEY CHECK(slot=1),
    identity BLOB NOT NULL CHECK(length(identity)=16)) STRICT;
  CREATE TABLE committed(
    operation BLOB PRIMARY KEY NOT NULL CHECK(length(operation)=16),
    scope BLOB UNIQUE NOT NULL CHECK(length(scope)=64),
    wrapped BLOB NOT NULL CHECK(length(wrapped)=60),
    nonce BLOB NOT NULL CHECK(length(nonce)=12),
    ciphertext BLOB NOT NULL CHECK(length(ciphertext) BETWEEN 17 AND 216)
  ) STRICT`;

export function initializeJournal(path,reference) {
  const identity = randomBytes(16);
  // Never reuse a partially initialized pair.
  for (const file of [reference,path]) {
    closeSync(openSync(file,'wx',0o600));
    const db = new DatabaseSync(file);
    try {
      db.exec(schema);
      db.prepare('INSERT INTO enrollment VALUES (1,?)').run(identity);
    } finally { db.close(); }
  }
}

function sameState(db) {
  if (db.prepare(`SELECT count(*) AS n FROM main.enrollment m
      JOIN trusted.enrollment t USING(slot,identity)`).get().n !== 1) return false;
  for (const [left,right] of [['main','trusted'],['trusted','main']]) {
    if (db.prepare(`SELECT * FROM ${left}.committed EXCEPT SELECT * FROM ${right}.committed LIMIT 1`).get()) {
      return false;
    }
  }
  return true;
}

export function accessJournal(path,reference,action,input) {
  const lookup = action==='lookup';
  if (!lookup && action!=='create') return 'unknown';
  const operation = input.subarray(0,16);
  const scope = input.subarray(16,80);
  if (!operation.some(Boolean) || (lookup ? input.length!==80 : input.length<169 || input.length>368)) {
    return 'unknown';
  }
  // Existing files only. Exclude aliases and links under the trusted-path assumption.
  const files = new Set();
  for (const file of [path,reference]) {
    const stat = lstatSync(file,{bigint:true});
    files.add(String(stat.dev)+"/"+String(stat.ino));
    if (!stat.isFile() || stat.nlink!==1n || !stat.size) return 'unknown';
  }
  if (files.size!==2) return 'unknown';
  const db = new DatabaseSync(path,{readOnly:lookup});
  try {
    db.prepare('ATTACH DATABASE ? AS trusted').run(reference);
    if (lookup) db.exec('PRAGMA query_only=ON; BEGIN');
    else {
      db.exec('PRAGMA main.synchronous=FULL; PRAGMA trusted.synchronous=FULL');
      for (const name of ['main','trusted']) {
        if (db.prepare(`PRAGMA ${name}.journal_mode`).get().journal_mode!=='delete') return 'unknown';
      }
      db.exec('BEGIN IMMEDIATE');
    }
    try {
      if (!sameState(db)) return 'unknown';
      if (lookup) {
        const row = db.prepare('SELECT 1 FROM main.committed WHERE operation=? AND scope=?').get(operation,scope);
        return row?'stored':'unknown';
      }
      for (const name of ['main','trusted']) {
        const result = db.prepare(`INSERT INTO ${name}.committed VALUES(?,?,?,?,?) ON CONFLICT DO NOTHING`)
          .run(operation,scope,input.subarray(80,140),input.subarray(140,152),input.subarray(152));
        if (result.changes!==1) return 'conflict';
      }
      if (!sameState(db)) return 'unknown';
      db.exec('COMMIT');
      return 'stored';
    } finally { if (db.isTransaction) db.exec('ROLLBACK'); }
  } finally { db.close(); }
}
