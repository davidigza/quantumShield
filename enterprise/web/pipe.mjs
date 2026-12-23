// Private serial test pipe. Callers must await each reply before the next request.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync } from 'node:fs';

export function host(demo = false) {
  const child = spawn('enterprise/records/target/debug/examples/test_host', demo ? ['--demo'] : [],
    { stdio: ['pipe', 'pipe', 'inherit'], timeout: demo ? 0 : 60000 });
  const exit = once(child, 'close');
  const chunks = child.stdout[Symbol.asyncIterator]();
  async function transport(action, record, data, expected, operation, control) {
    const writing = action === 'write' || action === 'writeTracked';
    assert.equal(data.length, writing ? 4 : 0);
    const frame = Buffer.alloc(45);
    frame[0] = demo && control ? control : {write:1, read:2, writeTracked:3, receipt:4}[action];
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
        if (control === 5 && reply.status === 'OK') {
          const image = Buffer.from(bytes);
          reply.revision = image.readBigUInt64BE(1).toString();
          reply.version = image.readUInt32BE(9);
          reply.prefix = image.subarray(13).toString('hex');
        }
        bytes.fill(0);
      }
    }
    return reply;
  }
  return {child, exit, transport};
}

export function launch(engine, headless = true) {
  const options = {headless};
  if (engine.name() === 'firefox' && process.platform === 'darwin') {
    const home = process.env.QS_RECORDS_BROWSER_HOME ?? (process.cwd() + '/target/browser-home');
    mkdirSync(home + '/Library/Application Support/Firefox/Profiles', {recursive:true});
    mkdirSync(home + '/Library/Caches/Firefox', {recursive:true});
    options.env = {...process.env, HOME:home, CFFIXED_USER_HOME:home};
  }
  return engine.launch(options);
}
