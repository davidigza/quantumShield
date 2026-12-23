import init, {Session} from '../target/web/policy.js';

export type OnlineSession = Readonly<{
  profile: 'managed-online';
  scope: string;
  lastSequence: bigint;
  minimumRevision: bigint;
}>;
export type Grant = Readonly<{scope: string; sequence: bigint; revision: bigint}>;
export type Delivery = Readonly<Grant & {bytes: Uint8Array}>;
/** Trusted application adapter. Keep authorization independent of the response.
 * Give the client exclusive ownership of each returned buffer. */
export interface Host {
  current(): Grant | null;
  receive(grant: Grant, signal: AbortSignal): Promise<Delivery>;
}
const limit = (1n << 64n) - 1n;
const array = Object.getPrototypeOf(Uint8Array.prototype);
const length = Object.getOwnPropertyDescriptor(array,'length')!.get!;
const brand = Object.getOwnPropertyDescriptor(array,Symbol.toStringTag)!.get!;
const buffer = Object.getOwnPropertyDescriptor(array,'buffer')!.get!;
const ordinary = Object.getOwnPropertyDescriptor(ArrayBuffer.prototype,'byteLength')!.get!;
function counter(value: bigint) {
  return typeof value === 'bigint' && value >= 0n && value <= limit;
}
function validScope(scope: string) {
  return typeof scope === 'string' && scope.length === 32 && /^[0-9a-f]{32}$/.test(scope) && !/^0+$/.test(scope);
}
function snapshot(input: Grant | null) {
  if (!input) return null;
  const {scope,sequence,revision} = input;
  return validScope(scope) && counter(sequence) && counter(revision)
    ? Object.freeze({scope,sequence,revision}) : null;
}
function same(a: Grant, b: Grant | null) {
  return b !== null && a.scope === b.scope && a.sequence === b.sequence && a.revision === b.revision;
}
export async function initializePolicy(trustedModule: Uint8Array<ArrayBuffer>) {
  if (!(trustedModule instanceof Uint8Array) || !trustedModule.byteLength) throw Error('Missing trusted module');
  await init({module_or_path:trustedModule});
  return Object.freeze({connect});
}
function connect(host: Host, session: OnlineSession, deadlineMs = 5000) {
  const {profile,scope,lastSequence,minimumRevision} = session;
  if (profile !== 'managed-online' || !validScope(scope) || !counter(lastSequence) ||
      !counter(minimumRevision) || minimumRevision === 0n || !Number.isInteger(deadlineMs) ||
      deadlineMs < 1 || deadlineMs > 2147483647) throw Error('Invalid read session');
  const gate = new Session(profile,scope,lastSequence,minimumRevision);
  let active: AbortController | undefined;
  let closed = false;

  /** The result is deliberately coarse. Delivery is a synchronous borrow. */
  async function read(consume: (bytes: Uint8Array) => undefined): Promise<boolean> {
    if (closed || active) return false;
    const controller = active = new AbortController();
    const expires = performance.now() + deadlineMs;
    const timer = setTimeout(() => controller.abort(),deadlineMs);
    let bytes: Uint8Array | undefined;
    try {
      const expected = snapshot(host.current());
      if (closed || !expected || performance.now() >= expires ||
          !gate.begin(expected.scope,expected.sequence,expected.revision)) return false;
      const aborted = new Promise<null>(resolve => {
        controller.signal.addEventListener('abort', () => resolve(null), {once:true});
      });
      if (performance.now() >= expires) return false;
      const incoming = host.receive(expected,controller.signal).then(reply => {
        const value = reply.bytes;
        if (brand.call(value) !== 'Uint8Array') return null;
        ordinary.call(buffer.call(value)); // Reject shared storage.
        try {
          const n = length.call(value);
          if (controller.signal.aborted || n === 0 || n > 1048576) return null;
          // A subview can share a pool with unrelated data. Expose only its own bytes.
          bytes = new Uint8Array(n);
          bytes.set(value);
          return snapshot(reply);
        } finally {
          if (length.call(value)) Uint8Array.prototype.fill.call(value,0);
        }
      });
      const actual = await Promise.race([incoming,aborted]);
      if (!bytes || !same(expected,actual) || !same(expected,snapshot(host.current()))) return false;
      const n = length.call(bytes);
      if (closed || controller.signal.aborted || performance.now() >= expires || n > 1048576 ||
          !gate.finish(expected.scope,expected.sequence,expected.revision,n)) return false;
      consume(bytes);
      return true;
    } catch { return false; }
    finally {
      clearTimeout(timer);
      if (bytes && length.call(bytes)) Uint8Array.prototype.fill.call(bytes,0);
      if (closed) gate.free();
      else gate.cancel();
      active = undefined;
    }
  }

  function dispose() {
    if (closed) return;
    closed = true;
    gate.revoke();
    if (active) active.abort();
    else gate.free();
  }
  return Object.freeze({read,dispose});
}
