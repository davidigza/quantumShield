import type {Host} from './client.js';

export type Submission = 'stored' | 'denied' | 'indeterminate';

function valid(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff;
}

type Format = 'text' | 'json' | 'bytes' | 'cents';
function post(format: Format, path: '/read' | '/submit' | '/receipt', signal: AbortSignal, body?: Uint8Array<ArrayBuffer>, operation?: string) {
  if (location.protocol !== 'https:') throw Error('HTTPS required');
  return fetch(new URL(path,location.origin),{
    method:'POST',signal,cache:'no-store',mode:'same-origin',credentials:'same-origin',redirect:'error',
    headers:{'X-Trial-Format':format,...(operation && {'X-Trial-Operation':operation}),...(body && {'Content-Type':'application/octet-stream'})},
    ...(body && {body})
  });
}

// Read at most the declared length even when the response stream disagrees.
async function bounded(response: Response, empty: boolean) {
  const length = response.headers.get('Content-Length');
  const size = Number(length);
  if (String(size) !== length || !Number.isInteger(size) ||
      (empty ? size !== 0 : size < 1 || size >= 1024) ||
      response.headers.has('Content-Encoding') || response.headers.get('Cache-Control') !== 'no-store' ||
      (!empty && response.headers.get('Content-Type') !== 'application/json')) {
    await response.body?.cancel();
    throw Error('Invalid response');
  }
  const bytes = new Uint8Array(size);
  const reader = response.body?.getReader();
  if (!reader && size) throw Error('Missing body');
  let offset = 0;
  try {
    while (reader) {
      const {done,value} = await reader.read();
      if (done) break;
      try {
        if (value.length > size-offset) throw Error('Oversized response');
        bytes.set(value,offset);
        offset += value.length;
      } finally { value.fill(0); }
    }
    if (offset !== size) throw Error('Truncated response');
    return bytes;
  } catch (error) {
    bytes.fill(0);
    await reader?.cancel();
    throw error;
  } finally { reader?.releaseLock(); }
}

/** One create attempt. Never automatically retry an uncertain outcome. */
export async function submitCents(cents: number, signal?: AbortSignal, operation = newOperation()): Promise<Submission> {
  if (!valid(cents)) throw RangeError('Expected unsigned 32-bit cents');
  const body = new Uint8Array(4);
  new DataView(body.buffer).setUint32(0,cents);
  return submit('cents',body,signal,operation);
}

async function submit(format: Format, body: Uint8Array<ArrayBuffer>, signal?: AbortSignal, operation = newOperation()): Promise<Submission> {
  try {
    checkOperation(operation);
    const timeout = AbortSignal.timeout(5000);
    const response = await post(format,'/submit',signal ? AbortSignal.any([signal,timeout]) : timeout,body,operation);
    await bounded(response,true);
    if (response.status === 201) return 'stored';
    if (response.status === 403) return 'denied';
    return 'indeterminate';
  } catch { return 'indeterminate'; }
  finally { body.fill(0); }
}

/** Adapter for the fixed synthetic JSON record. The grant comes from the trusted host. */
export function centsHost(current: Host['current']): Host {
  return adapter(current,'cents');
}

function adapter(current: Host['current'], format: Format): Host {
  const binary = format !== 'cents';
  const host: Host = {
    current,
    async receive(grant,signal) {
      const response = await post(format,'/read',signal);
      if (response.status !== 200) {
        await response.body?.cancel();
        throw Error('Denied');
      }
      const bytes = await bounded(response,false);
      try {
        const text = new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);
        const parsed = JSON.parse(text)?.record;
        const record = binary ? parsed : {cents:parsed?.cents};
        if (binary ? !Array.isArray(record) || !record.length || record.length > 200 ||
          !record.every((n: unknown) => valid(n) && n <= 255) : !valid(record.cents)) {
          throw Error('Invalid payload');
        }
        const expected = {scope:grant.scope,sequence:String(grant.sequence),revision:String(grant.revision),record,...(binary && {format})};
        if (text !== JSON.stringify(expected)) throw Error('Unexpected record');
        return {...grant,bytes:binary ? Uint8Array.from(record) : new TextEncoder().encode(JSON.stringify(record))};
      } finally { bytes.fill(0); }
    }
  };
  return Object.freeze(host);
}

export function bytesHost(current: Host['current']): Host {
  return adapter(current,'bytes');
}

export function textHost(current: Host['current']): Host {
  return adapter(current,'text');
}

export function jsonHost(current: Host['current']): Host {
  return adapter(current,'json');
}

function checkBytes(value: Uint8Array) {
  const proto = Object.getPrototypeOf(Uint8Array.prototype);
  const buffer = Object.getOwnPropertyDescriptor(proto,'buffer')!.get!.call(value);
  const length = Object.getOwnPropertyDescriptor(proto,'length')!.get!.call(value);
  if (!(value instanceof Uint8Array) || !(buffer instanceof ArrayBuffer) ||
      length < 1 || length > 200) throw RangeError('Expected 1 to 200 bytes');
}

export async function submitBytes(value: Uint8Array, signal?: AbortSignal, operation = newOperation()) {
  checkBytes(value);
  return submit('bytes',new Uint8Array(value),signal,operation);
}

function encode(text: string) {
  if (typeof text !== 'string' || !text.length || text.length > 200 ||
      /[\uD800-\uDFFF]/u.test(text)) throw RangeError('Invalid text');
  const bytes = new TextEncoder().encode(text);
  if (bytes.length > 200) {
    bytes.fill(0);
    throw RangeError('Expected at most 200 UTF-8 bytes');
  }
  return bytes;
}

export async function submitText(text: string, signal?: AbortSignal, operation = newOperation()) {
  return submit('text',encode(text),signal,operation);
}

export function decodeText(bytes: Uint8Array) {
  checkBytes(bytes);
  return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);
}

// Require compact JSON that survives a JavaScript parse/stringify round trip.
function parse(text: string): unknown {
  const value = JSON.parse(text,(key,v: unknown) => {
    if (/[\uD800-\uDFFF]/u.test(key) || (typeof v === 'string' && /[\uD800-\uDFFF]/u.test(v))) {
      throw Error('Invalid Unicode');
    }
    if (typeof v === 'number' && !Number.isSafeInteger(v)) throw Error('Expected safe integer');
    return v;
  });
  if (JSON.stringify(value) !== text) {
    throw Error('Invalid JSON record');
  }
  return value;
}

export async function submitJson(text: string, signal?: AbortSignal, operation = newOperation()) {
  const bytes = encode(text);
  try { parse(text); }
  catch { bytes.fill(0); throw Error('Invalid JSON record'); }
  return submit('json',bytes,signal,operation);
}

export function decodeJson(bytes: Uint8Array): unknown {
  try { return parse(decodeText(bytes)); }
  catch { throw Error('Invalid JSON record'); }
}

export function newOperation(): string {
  const id = crypto.getRandomValues(new Uint8Array(16));
  const value = Array.from(id,b=>b.toString(16).padStart(2,'0')).join('');
  checkOperation(value);
  return value;
}

function checkOperation(value: string) {
  if (typeof value !== 'string' || value.length !== 32 || !/^[0-9a-f]{32}$/.test(value) ||
      /^0+$/.test(value)) throw Error('Invalid operation');
}

/** Historical result only. Missing evidence never licenses another write. */
export async function receipt(format: Format, operation: string): Promise<'stored'|'indeterminate'> {
  try {
    checkOperation(operation);
    const response = await post(format,'/receipt',AbortSignal.timeout(5000),undefined,operation);
    await bounded(response,true);
    if (response.status === 200 && response.headers.get('X-Trial-Operation') === operation) return 'stored';
  } catch { /* No verified result. */ }
  return 'indeterminate';
}
