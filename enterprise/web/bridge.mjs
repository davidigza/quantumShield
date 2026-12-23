// Synthetic integration test only. The Rust host owns the data and wrapping keys.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium, firefox, webkit } from 'playwright';
import { records } from './client.ts';

const source = readFileSync('target/enterprise-web/client.js', 'utf8');
async function exercise(factory, transport) {
  const connect = () => factory(async req => {
    const reply = await transport(req.action, req.record, Array.from(req.bytes ?? []), req.expected ?? null, req.operation);
    if (reply.bytes) reply.bytes = Uint8Array.from(reply.bytes);
    return reply;
  });
  const client = connect();
  const second = connect();
  let expected = null;
  let stale;
  const id = '02'.repeat(16);
  const other = '03'.repeat(16);
  const denied = value => !value.ok && value.error === 'Denied' && !('value' in value);
  if (!denied(await client.read(id))) return false;
  for (const n of [1, 2]) {
    const input = Uint8Array.of(n, 255, 0, 40);
    if (!(await client.write(id, input, expected)).ok || !denied(await client.write(other, input, null)) ||
        !denied(await client.read(other))) return false;
    const opened = await client.read(id);
    if (!opened.ok) return false;
    try {
      if (opened.value.bytes.length !== 4 || !opened.value.bytes.every((v, i) => v === input[i])) return false;
    } finally { opened.value.bytes.fill(0); }
    expected = opened.value.revision;
    if (expected !== String(n)) return false;
    if (n === 1) {
      const earlier = await second.read(id);
      if (!earlier.ok) return false;
      stale = earlier.value.revision;
      earlier.value.bytes.fill(0);
    }
  }
  for (const condition of [null, stale, '18446744073709551615']) {
    const rejected = await second.write(id, Uint8Array.of(9, 9, 9, 9), condition);
    if (rejected.ok || rejected.error !== 'Conflict') return false;
  }
  second.dispose();
  const unchanged = await client.read(id);
  if (!unchanged.ok) return false;
  try {
    if (unchanged.value.revision !== '2' || unchanged.value.bytes[0] !== 2) return false;
  } finally {
    unchanged.value.bytes.fill(0);
  }
  // Drop the reply after the host has actually committed.
  const operation = '11'.repeat(16);
  const competing = '22'.repeat(16);
  let attempts = 0;
  const loseAck = () => factory(async req => {
    attempts++;
    await transport(req.action, req.record, Array.from(req.bytes), req.expected, req.operation);
    throw Error('Lost acknowledgement');
  });
  const unreliable = loseAck();
  const uncertain = await unreliable.writeTracked(id, Uint8Array.of(3, 0, 0, 0), expected, operation);
  unreliable.dispose();
  if (uncertain.ok || uncertain.error !== 'Indeterminate' || attempts !== 1) return false;
  const latest = await client.read(id);
  if (!latest.ok) return false;
  try {
    if (latest.value.bytes[0] !== 3 || latest.value.revision !== '3') return false;
  } finally { latest.value.bytes.fill(0); }
  const replacement = Uint8Array.of(4, 0, 0, 0);
  const duplicate = await client.writeTracked(id, replacement, '3', operation);
  if (duplicate.ok || duplicate.error !== 'Conflict') return false;
  const loser = await client.writeTracked(id, replacement, '2', competing);
  if (loser.ok || loser.error !== 'Conflict') return false;
  const missing = await client.receipt(id, competing);
  if (missing.ok || missing.error !== 'Indeterminate') return false;
  if (!denied(await client.receipt(other, operation))) return false;
  if (!(await client.writeTracked(id, replacement, '3', '33'.repeat(16))).ok) return false;
  const historical = await client.receipt(id, operation);
  if (!historical.ok || historical.value !== '3') return false;
  const newest = await client.receipt(id, '33'.repeat(16));
  if (!newest.ok || newest.value !== '4') return false;
  // Keep the original untracked lost-acknowledgement path covered as well.
  const untracked = loseAck();
  const lost = await untracked.write(id, Uint8Array.of(5, 0, 0, 0), '4');
  untracked.dispose();
  if (lost.ok || lost.error !== 'Indeterminate' || attempts !== 2) return false;
  const finalRead = await client.read(id);
  if (!finalRead.ok) return false;
  try {
    if (finalRead.value.revision !== '5' || finalRead.value.bytes[0] !== 5) return false;
  } finally { finalRead.value.bytes.fill(0); }
  // Hold back a real committed reply beyond the client deadline.
  const delayedId = '44'.repeat(16);
  let dispatched, held, cancellation, submissions = 0;
  const stalled = factory((req, signal) => {
    submissions++;
    held = req.bytes;
    cancellation = signal;
    dispatched = transport(req.action, req.record, Array.from(req.bytes), req.expected, req.operation);
    return new Promise(() => {});
  }, 20);
  const timed = await stalled.writeTracked(id, Uint8Array.of(6, 0, 0, 0), '5', delayedId);
  if (timed.ok || timed.error !== 'Indeterminate' || !cancellation.aborted ||
      !held.every(v => v === 0) || submissions !== 1) return false;
  stalled.dispose();
  if ((await dispatched).status !== 'OK') return false;
  const recovered = await client.receipt(id, delayedId);
  if (!recovered.ok || recovered.value !== '6') return false;
  // Close the session while validating a real acknowledgement. The host
  // has committed, so reconcile under an independent authorized session.
  const closingId = '55'.repeat(16);
  let closingCalls = 0, borrowed, signal;
  const closing = factory(async (req, cancellation) => {
    closingCalls++;
    borrowed = req.bytes;
    signal = cancellation;
    const response = await transport(req.action, req.record, Array.from(req.bytes), req.expected, req.operation);
    return new Proxy(response, {
      ownKeys(target) {
        queueMicrotask(() => closing.dispose());
        return Reflect.ownKeys(target);
      }
    });
  });
  const closed = await closing.writeTracked(id, Uint8Array.of(7, 0, 0, 0), '6', closingId);
  if (closed.ok || closed.error !== 'Indeterminate' || closingCalls !== 1 ||
      !signal.aborted || !borrowed.every(v => v === 0)) return false;
  const committed = await client.receipt(id, closingId);
  if (!committed.ok || committed.value !== '7') return false;
  client.dispose();
  const after = await client.read(id);
  return !after.ok && after.error === 'Disposed';
}

async function run(engine) {
  const child = spawn('enterprise/records/target/debug/examples/test_host', [],
    { stdio: ['pipe', 'pipe', 'inherit'], timeout: 60000 });
  const exit = once(child, 'close');
  const chunks = child.stdout[Symbol.asyncIterator]();
  async function transport(action, record, data, expected, operation) {
    const writing = action === 'write' || action === 'writeTracked';
    assert.equal(data.length, writing ? 4 : 0);
    const frame = Buffer.alloc(45);
    frame[0] = {write:1, read:2, writeTracked:3, receipt:4}[action];
    if (action === 'writeTracked' || action === 'receipt') {
      assert.equal(frame.write(operation, 29, 16, 'hex'), 16);
    }
    frame.write(record, 1, 16, 'hex');
    if (writing) assert.notEqual(expected, undefined);
    frame.writeBigUInt64BE(expected === null ? 0n : BigInt(expected), 17);
    frame.set(data, 25);
    child.stdin.write(frame, () => frame.fill(0));
    const reply = {action, record, status: 'Denied'};
    for (let offset = 0, bytes = []; offset < 29;) {
      const {value, done} = await chunks.next();
      assert(!done && value.length <= 29 - offset);
      bytes.push(...value);
      offset += value.length;
      value.fill(0);
      if (offset === 29) {
        if (operation) reply.operation = Buffer.from(bytes.slice(13)).toString('hex');
        reply.status = ['Denied', 'OK', 'Conflict', 'Aborted', 'Indeterminate'][bytes[0]];
        if (reply.status === 'OK' && (action === 'read' || action === 'receipt')) {
          reply.revision = Buffer.from(bytes.slice(1, 9)).readBigUInt64BE().toString();
          if (action === 'read') reply.bytes = bytes.slice(9, 13);
        }
        bytes.fill(0);
      }
    }
    return reply;
  }
  let browser;
  try {
    if (!engine) {
      assert(await exercise(records, transport));
    } else {
      const options = {};
      if (engine === firefox && process.platform === 'darwin') {
        const home = process.env.QS_RECORDS_BROWSER_HOME ?? (process.cwd() + '/target/browser-home');
        mkdirSync(home + '/Library/Application Support/Firefox/Profiles', {recursive:true});
        mkdirSync(home + '/Library/Caches/Firefox', {recursive:true});
        options.env = {...process.env, HOME:home, CFFIXED_USER_HOME:home};
      }
      browser = await engine.launch(options);
      const page = await browser.newPage({offline: true});
      await page.exposeFunction('bankTestPipe', transport);
      const url = 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
      await page.evaluate(async url => { globalThis.factory = (await import(url)).records; }, url);
      assert(await page.evaluate(async fn => {
        const { exercise } = await import(fn);
        return exercise(globalThis.factory, globalThis.bankTestPipe);
      }, 'data:text/javascript;base64,' + Buffer.from('export ' + exercise.toString()).toString('base64')));
    }
    child.stdin.end();
    assert.equal((await exit)[0], 0);
    const version = browser?.version() ?? process.version;
    console.log(engine?.name() ?? 'Node', version, 'synthetic Rust record bridge passed');
    return version;
  } finally {
    child.kill();
    await browser?.close();
  }
}

const versions = {};
for (const engine of [null, chromium, firefox, webkit]) {
  const version = await run(engine);
  if (engine) versions[engine.name()] = version;
}
if (process.env.QS_RECORDS_CAPTURE_ENGINES === '1') {
  writeFileSync('target/enterprise-web/engines.json', JSON.stringify(versions), {flag: 'wx'});
}
