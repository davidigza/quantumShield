import { records } from './client.ts';
import assert from 'node:assert/strict';

const id = '01'.repeat(16);
const input = Uint8Array.of(35, 44);
const reply = { action: 'read', record: id, status: 'OK', bytes: input, revision: '1' };
const error = name => ({ok: false, error: name});
let calls = 0, borrowed;
const client = records(async request => {
  calls++;
  if (request.action === 'read') return reply;
  borrowed = request.bytes;
  await Promise.resolve();
  assert.equal(borrowed[0], 35);
  return { action: 'write', record: request.record, status: 'OK' };
});
const detached = new Uint8Array(8);
structuredClone(detached, {transfer:[detached.buffer]});
const tooLong = new Uint8Array(1_048_577);
Object.defineProperty(tooLong, 'length', {value: 1});
for (const invalid of [null, new Uint8Array(), detached, tooLong, new Uint16Array(1),
                        new Uint8Array(new SharedArrayBuffer(2)), new Proxy(input, {})]) {
  assert.deepEqual(await client.write(id, invalid, null), error('InvalidInput'));
  assert.deepEqual(await records(async () => ({...reply, bytes:invalid})).read(id), error('InvalidReply'));
}
for (const invalid of ['0'.repeat(32), id+'0', 'a', {}, undefined]) {
  assert.deepEqual(await client.read(invalid), error('InvalidInput'));
}
for (const revision of [undefined, '', '0', '01', '-1', '1.0', '1 ', '18446744073709551616', 1, 1n, {}]) {
  assert.deepEqual(await client.write(id, input, revision), error('InvalidInput'));
  assert.deepEqual(await records(async () => ({...reply, revision})).read(id), error('InvalidReply'));
}
assert.deepEqual(await records(async () => ({...reply, revision:null})).read(id), error('InvalidReply'));
for (const revision of ['9007199254740993', '18446744073709551615']) {
  let received;
  const full = records(async req => {
    if (req.action === 'read') return {...reply, revision};
    received = req.expected;
    return {action:'write', record:id, status:'Aborted'};
  });
  const result = await full.read(id);
  assert.equal(result.value.revision, revision);
  result.value.bytes.fill(0);
  assert.deepEqual(await full.write(id, input, revision), error('Aborted'));
  assert.equal(received, revision);
}
assert.equal(calls, 0);
const write = client.write(id, input, null);
input[0] = 0;
assert.deepEqual(await client.read(id), error('Busy'));
assert.deepEqual(await write, {ok:true, value:undefined});
assert(borrowed.every(b => b === 0) && input[1] === 44);
const copy = await client.read(id);
assert(copy.ok);
copy.value.bytes.fill(0);
assert.equal(input[1], 44);
const max = new Uint8Array(1_048_576);
assert((await records(async () => ({...reply, bytes:max})).read(id)).ok);

for (const invalid of [null, {...reply, record:'02'.repeat(16)}, {...reply, status:'Denied'},
                        {...reply, action:'write'}, {...reply, tenant:0}, Object.create(reply),
                        {...reply, get bytes() { throw Error('Unexpected getter'); }}]) {
  assert.deepEqual(await records(async () => invalid).read(id), error('InvalidReply'));
}
for (const action of ['read', 'write']) {
  for (const status of ['Denied', 'Unavailable']) {
    const blocked = records(async () => ({ record:id, action, status }));
    assert.deepEqual(await blocked[action](id, input, null), error(action === 'write' && status === 'Unavailable' ? 'Indeterminate' : status));
  }
}
const failed = records(async request => {
  borrowed = request.bytes;
  throw Error('Synthetic private detail');
});
assert.deepEqual(await failed.write(id, input, null), error('Indeterminate'));
assert(borrowed.every(b => b === 0));
const ack = { action:'write', record:id, status:'OK' };
for (const status of ['Conflict', 'Aborted', 'Indeterminate']) {
  const host = records(async ({action}) => ({...ack, action, status}));
  assert.deepEqual(await host.write(id, input, null), error(status));
  assert.deepEqual(await host.read(id), error('InvalidReply'));
}
for (const bad of [null, {...ack, extra:1}, {...ack, record:'02'.repeat(16)}, reply,
                   new Proxy(ack, { ownKeys() { throw Error('private'); } })]) {
  let attempts = 0;
  const host = records(async request => {
    attempts++;
    borrowed = request.bytes;
    return bad;
  });
  assert.deepEqual(await host.write(id, input, null), error('Indeterminate'));
  assert.equal(attempts, 1);
  assert(borrowed.every(b => b === 0));
}
const closing = records(async request => {
  borrowed = request.bytes;
  return ack;
});
const pending = closing.write(id, input, null);
closing.dispose();
assert.deepEqual(await pending, error('Indeterminate'));
assert(borrowed.every(b => b === 0));
const late = client.read(id);
client.dispose();
client.dispose();
assert.deepEqual(await late, error('Disposed'));
assert.deepEqual(await client.write(id, input, null), error('Disposed'));
assert.equal(calls, 3);

for (const name of ['byteLength', 'fill']) {
  let retained;
  const bank = records(async request => {
    retained = request.bytes;
    Object.defineProperty(retained, name, {
      value: name === 'byteLength' ? 0 : () => { throw Error('Overridden fill'); }
    });
    return {action: 'write', record: request.record, status: 'OK'};
  });
  const result = await bank.write(id, Uint8Array.of(9, 8, 7), null);
  assert(result.ok && retained.every(byte => byte === 0), 'Write copy was not cleared');
}
const operation = 'af'.repeat(16);
const confirmed = {action:'receipt', record:id, operation, status:'OK', revision:'18446744073709551615'};
const trackedAck = {action:'writeTracked', record:id, operation, status:'OK'};
const submissions = [];
const tracking = records(async req => {
  submissions.push(req);
  if (req.action === 'receipt') return confirmed;
  throw Error('Dropped acknowledgement');
});
for (const bad of [null, undefined, operation.toUpperCase(), '0'.repeat(32), '1', 42]) {
  assert.deepEqual(await tracking.writeTracked(id, input, null, bad), error('InvalidInput'));
  assert.deepEqual(await tracking.receipt(id, bad), error('InvalidInput'));
}
assert.deepEqual(await tracking.writeTracked(id, input, '00', operation), error('InvalidInput'));
assert.equal(submissions.length, 0);
const dropped = tracking.writeTracked(id, input, '1', operation);
assert.deepEqual(await tracking.receipt(id, operation), error('Busy'));
assert.deepEqual(await dropped, error('Indeterminate'));
assert.deepEqual(await tracking.receipt(id, operation), {ok:true, value:confirmed.revision});
assert.deepEqual(submissions, [
  {action:'writeTracked', record:id, expected:'1', operation, bytes:new Uint8Array(input.length)},
  {action:'receipt', record:id, operation}
]);
assert.equal(input[1], 44);
assert((await records(async () => trackedAck).writeTracked(id, input, null, operation)).ok);
for (const bad of [{operation:id}, {record:operation}, {operation:undefined}, {extra:42}, {action:'write'}]) {
  assert.deepEqual(await records(async () => ({...trackedAck,...bad})).writeTracked(id,input,null,operation),
    error('Indeterminate'));
  assert.deepEqual(await records(async () => ({...confirmed,...bad})).receipt(id,operation), error('InvalidReply'));
}
for (const revision of [0, '0', '01', '18446744073709551616', undefined]) {
  assert.deepEqual(await records(async () => ({...confirmed,revision})).receipt(id,operation), error('InvalidReply'));
}
for (const status of ['Indeterminate', 'Denied', 'Unavailable']) {
  assert.deepEqual(await records(async req => ({...req,status})).receipt(id,operation), error(status));
}
const mutate = records(async req => {
  req.operation = id;
  return {...confirmed,operation:req.operation};
});
assert.deepEqual(await mutate.receipt(id,operation), error('InvalidReply'));
const checking = tracking.receipt(id,operation);
tracking.dispose();
assert.deepEqual(await checking,error('Disposed'));
assert.deepEqual(await tracking.writeTracked(id,input,null,operation),error('Disposed'));
for (const invalid of [0, -1, 0.1, NaN, Infinity, 2 ** 31, '100', null]) {
  assert.throws(() => records(async () => reply, invalid), RangeError);
}

for (const action of ['read', 'receipt', 'write', 'writeTracked']) {
  const writing = action.startsWith('write');
  const args = {read:[id], receipt:[id,operation], write:[id,input,null],
    writeTracked:[id,input,null,operation]}[action];
  for (const close of [false, true]) {
    let count = 0, signal, temporary, settle;
    const stalled = records((request, cancellation) => {
      count++;
      if (count === 2 && request.action === 'receipt') return Promise.resolve(confirmed);
      temporary = request.bytes;
      signal = cancellation;
      return new Promise((resolve, reject) => {
        settle = () => close ? reject(Error('Late transport failure')) : resolve(reply);
      });
    }, close ? 30_000 : 10);
    const pending = stalled[action](...args);
    assert.equal(signal.aborted, false);
    if (close) {
      stalled.dispose();
      stalled.dispose();
      assert.equal(signal.aborted, true);
    }
    const result = await pending;
    assert.deepEqual(result, error(writing ? 'Indeterminate' : close ? 'Disposed' : 'Unavailable'));
    assert.equal(count, 1);
    assert.equal(signal.aborted, true);
    if (writing) {
      assert(temporary.every(value => value === 0));
      assert.equal(input[1], 44);
    }
    settle();
    if (!close) {
      assert.deepEqual(await stalled.receipt(id,operation), {ok:true, value:confirmed.revision});
      assert.equal(count, 2);
    }
    stalled.dispose();
  }
}
// An abort handler can synchronously resolve a late success.
const lateSuccess = records((request, signal) => new Promise(resolve => {
  signal.addEventListener('abort', () => resolve(trackedAck), {once:true});
}), 10);
assert.deepEqual(await lateSuccess.writeTracked(id, input, null, operation), error('Indeterminate'));
// A timer cannot interrupt synchronous reply inspection. Advance only the
// monotonic test clock so the regression never depends on scheduler speed.
const clock = Object.getOwnPropertyDescriptor(globalThis, 'performance');
try {
  let now = 0;
  Object.defineProperty(globalThis, 'performance', {configurable:true, value:{now: () => now}});
  for (const [action, response, args] of [
    ['read', reply, [id]],
    ['receipt', confirmed, [id,operation]],
    ['write', ack, [id,input,null]],
    ['writeTracked', trackedAck, [id,input,null,operation]]
  ]) {
    for (const mode of ['expire', 'dispose', 'queued-expire', 'queued-dispose']) {
      const close = mode.endsWith('dispose');
      let count = 0, cancellation, temporary;
      const bank = records(async (request, signal) => {
        count++;
        cancellation = signal;
        temporary = request.bytes;
        return new Proxy(response, {
          ownKeys(target) {
            const interrupt = () => {
              if (close) bank.dispose();
              else now += 1000;
            };
            if (mode.startsWith('queued')) queueMicrotask(interrupt);
            else interrupt();
            return Reflect.ownKeys(target);
          }
        });
      }, 1000);
      const result = await bank[action](...args);
      const writing = action.startsWith('write');
      assert(!result.ok, 'Expired or disposed reply escaped decoding');
      assert.deepEqual(result, error(writing ? 'Indeterminate' : close ? 'Disposed' : 'Unavailable'));
      assert.equal(cancellation.aborted, true);
      assert.equal(count, 1);
      if (writing) assert(temporary.every(value => value === 0));
      assert.equal(input[1], 44);
      bank.dispose();
    }
  }
} finally {
  Object.defineProperty(globalThis, 'performance', clock);
}
console.log('BANK-05, BANK-25, BANK-29 and BANK-38 synthetic transport boundary passed');
