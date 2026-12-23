// Private synthetic online authority. Only the authenticated host selects grants.
// No record data, credential or key is persisted here.
import {DatabaseSync} from 'node:sqlite';

function encode(value, zero = false) {
  if (typeof value !== 'bigint' || value < (zero ? 0n : 1n) || value > 0xffffffffffffffffn) {
    throw Error('Invalid counter');
  }
  // SQLite signed integers cannot represent the complete u64 range.
  return value.toString().padStart(20,'0');
}

function id(scope) {
  if (typeof scope !== 'string' || scope.length !== 32 ||
      !/^[0-9a-f]{32}$/.test(scope) || /^0+$/.test(scope)) throw Error('Invalid scope');
  return scope;
}

// For fresh fixtures and live connections only. Backups have a separate admission path.
export function authority(path) {
  return openAuthority(path, null);
}

export function restoreAuthority(path, trusted) {
  // The trusted list must come from outside the backup and cover tombstones.
  if (!Array.isArray(trusted) || !trusted.length) throw Error('Missing recovery authority');
  const expected = new Map();
  for (const {scope,lastSequence,minimumRevision,revoked} of trusted) {
    if (expected.has(id(scope)) || typeof revoked !== 'boolean') throw Error('Invalid recovery authority');
    expected.set(scope,{last:encode(lastSequence,true),revision:encode(minimumRevision),revoked:Number(revoked)});
  }
  return openAuthority(path, expected);
}

function verifyRecovery(db, expected) {
  db.exec('BEGIN EXCLUSIVE');
  try {
    for (const row of db.prepare('SELECT scope,last,revision,revoked FROM grants').iterate()) {
      const current = expected.get(row.scope);
      if (!current || row.last !== current.last || row.revision !== current.revision ||
          row.revoked !== current.revoked) throw Error('Recovery mismatch');
      expected.delete(row.scope);
    }
    if (expected.size) throw Error('Recovery mismatch');
  } finally { db.exec('ROLLBACK'); }
}

function openAuthority(path, expected) {
  const db = new DatabaseSync(path);
  try {
    db.exec('PRAGMA busy_timeout=3000; PRAGMA synchronous=FULL;');
    if (expected) verifyRecovery(db,expected);
    else createSchema(db);
    return operations(db);
  } catch (error) {
    db.close();
    throw error;
  }
}

function createSchema(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS grants (
      scope TEXT PRIMARY KEY, last TEXT NOT NULL, revision TEXT NOT NULL,
      revoked INTEGER NOT NULL DEFAULT 0
    ) STRICT;`);
}

function operations(db) {
  const lookup = db.prepare('SELECT last,revision FROM grants WHERE scope=? AND revoked=0');
  const reserve = db.prepare(`UPDATE grants SET last=?
    WHERE scope=? AND last<? AND revision=? AND revoked=0`);

  function serve({scope,sequence,revision}, produce, dispatch, deferred = false) {
    const seq = encode(sequence);
    const rev = encode(revision);
    if (reserve.run(seq,id(scope),seq,rev).changes !== 1) return false;
    const bytes = produce();
    const release = data => enqueue(scope,seq,rev,data,dispatch);
    return deferred ? Promise.resolve(bytes).then(release) : release(bytes);
  }

  function enqueue(scope,seq,rev,bytes,dispatch) {
    let handedOff = false;
    try {
      if (!(bytes instanceof Uint8Array) || bytes.length < 1 || bytes.length > 1048576) return false;
      db.exec('BEGIN IMMEDIATE');
      try {
        const row = lookup.get(scope);
        if (row?.last !== seq || row.revision !== rev) return false;
        // Only the synchronous enqueue is serialized with revocation.
        dispatch(bytes);
        handedOff = true;
        return true;
      } finally { db.exec('ROLLBACK'); } // Release read guard, no changes in this transaction.
    } finally {
      if (!handedOff && bytes instanceof Uint8Array) bytes.fill(0);
    }
  }

  return Object.freeze({
    enroll(scope, revision) {
      db.prepare('INSERT INTO grants(scope,last,revision) VALUES(?,?,?)')
        .run(id(scope),encode(0n,true),encode(revision));
    },
    checkpoint(scope) {
      const row = lookup.get(id(scope));
      if (!row) return null;
      const lastSequence = BigInt(row.last);
      const minimumRevision = BigInt(row.revision);
      if (row.last !== encode(lastSequence,true) || row.revision !== encode(minimumRevision)) {
        throw Error('Invalid checkpoint');
      }
      return Object.freeze({profile:'managed-online',scope,lastSequence,minimumRevision});
    },
    advance(scope, revision) {
      const next = encode(revision);
      return db.prepare('UPDATE grants SET revision=? WHERE scope=? AND revision<? AND revoked=0')
        .run(next,id(scope),next).changes === 1;
    },
    revoke(scope) {
      db.prepare('UPDATE grants SET revoked=1 WHERE scope=?').run(id(scope));
    },
    // The reservation commits independently. Crashes, errors or lost responses
    // must not allow the same operation to be dispatched a second time.
    serve(grant,produce,dispatch) { return serve(grant,produce,dispatch); },
    async serveAsync(grant,produce,dispatch) { return serve(grant,produce,dispatch,true); },
    close() { db.close(); }
  });
}
