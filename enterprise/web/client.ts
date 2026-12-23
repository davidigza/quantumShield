// The injected function is already bound to one opaque authenticated session.
export type Request =
  | Readonly<{ action: 'read', record: string }>
  | Readonly<{ action: 'receipt', record: string, operation: string }>
  | Readonly<{ action: 'writeTracked', record: string, bytes: Uint8Array, expected: string | null, operation: string }>
  | Readonly<{ action: 'write', record: string, bytes: Uint8Array, expected: string | null }>;

export type AuthenticatedTransport = (request: Request, signal: AbortSignal) => Promise<unknown>;
type Failure = 'InvalidInput' | 'Denied' | 'Unavailable' | 'InvalidReply' | 'Busy' | 'Disposed'
  | 'Conflict' | 'Aborted' | 'Indeterminate';
type Result<T> = { ok: true, value: T } | { ok: false, error: Failure };

type Snapshot = Readonly<{ bytes: Uint8Array, revision: string }>;

// Preserve the entire u64 range through JSON.
function validRevision(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 20 && /^[1-9][0-9]*$/.test(value) &&
    (value.length < 20 || value <= '18446744073709551615');
}

const clear = Uint8Array.prototype.fill;
const prototype = Object.getPrototypeOf(Uint8Array.prototype);
const brand = Object.getOwnPropertyDescriptor(prototype, Symbol.toStringTag)!.get!;
const lengthOf = Object.getOwnPropertyDescriptor(prototype, 'length')!.get!;
const bufferOf = Object.getOwnPropertyDescriptor(prototype, 'buffer')!.get!;
const bufferLength = Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, 'byteLength')!.get!;

function snapshot(value: unknown): Uint8Array | undefined {
  try {
    if (brand.call(value) !== 'Uint8Array') return;
    bufferLength.call(bufferOf.call(value)); // Exclude shared memory.
    const size = lengthOf.call(value);
    if (size < 1 || size > 1_048_576) return;
    const copy = new Uint8Array(size);
    copy.set(value as Uint8Array);
    return copy;
  } catch {
    return;
  }
}

function validId(value: unknown): value is string {
  return typeof value === 'string' && value.length === 32 &&
    /^[0-9a-f]{32}$/.test(value) && !/^0+$/.test(value);
}

type Output = Snapshot | string | undefined;

// Accept only exact data properties. Never forward provider error details.
function decode(reply: unknown, request: Request): Result<Output> {
  const { action, record } = request;
  const writing = action === 'write' || action === 'writeTracked';
  const invalid: Result<never> = { ok: false, error: writing ? 'Indeterminate' : 'InvalidReply' };
  if (!reply || typeof reply !== 'object' || Object.getPrototypeOf(reply) !== Object.prototype) return invalid;
  const count = Reflect.ownKeys(reply).length;
  const field = (name: string): unknown => Object.getOwnPropertyDescriptor(reply, name)?.value;
  if (field('record') !== record || field('action') !== action) return invalid;
  const tracked = action === 'writeTracked' || action === 'receipt';
  if (tracked && field('operation') !== request.operation) return invalid;
  const base = tracked ? 4 : 3;
  const status = field('status');
  if (count === base && (status === 'Denied' ||
      (!writing && status === 'Unavailable') ||
      (writing && (status === 'Conflict' || status === 'Aborted')) ||
      (action !== 'read' && status === 'Indeterminate'))) {
    return { ok: false, error: status };
  }
  if (status !== 'OK') return invalid;
  if (writing) return count === base ? { ok: true, value: undefined } : invalid;
  const revision = field('revision');
  if (count !== 5 || !validRevision(revision)) return invalid;
  if (action === 'receipt') return { ok: true, value: revision };
  const bytes = snapshot(field('bytes'));
  return bytes ? { ok: true, value: { bytes, revision } } : invalid;
}

export function records(transport: AuthenticatedTransport, timeoutMs = 30_000) {
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 2_147_483_647) {
    throw new RangeError('Invalid request timeout');
  }
  let cancelPending: (() => void) | undefined;
  let session: AuthenticatedTransport | undefined = transport;
  let busy = false;
  const disposed = () => session === undefined;

  function invoke(request: Extract<Request, {action: 'read'}>): Promise<Result<Snapshot>>;
  function invoke(request: Extract<Request, {action: 'receipt'}>): Promise<Result<string>>;
  function invoke(request: Extract<Request, {action: 'write' | 'writeTracked'}>): Promise<Result<undefined>>;
  async function invoke(request: Request): Promise<Result<Output>> {
    if (!session) return { ok: false, error: 'Disposed' };
    if (busy) return { ok: false, error: 'Busy' };
    const writing = request.action === 'write' || request.action === 'writeTracked';
    if (!validId(request.record) ||
        ('operation' in request && !validId(request.operation)) ||
        (writing && request.expected !== null && !validRevision(request.expected))) {
      return { ok: false, error: 'InvalidInput' };
    }
    const bytes = writing ? snapshot(request.bytes) : undefined;
    if (writing && !bytes) return { ok: false, error: 'InvalidInput' };
    busy = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const controller = new AbortController();
      const deadline = performance.now() + timeoutMs;
      // Settle locally even if the transport ignores cancellation indefinitely.
      const stopped = new Promise<void>(resolve => {
        cancelPending = () => {
          resolve();
          controller.abort();
        };
        timer = setTimeout(cancelPending, timeoutMs);
      });
      // Preserve the original correlation fields even if the transport mutates its copy.
      const pending = session(writing ? { ...request, bytes: bytes! } : { ...request }, controller.signal);
      const reply = await Promise.race([pending, stopped]);
      const interrupted = (): Result<never> | undefined => {
        if (!disposed() && !controller.signal.aborted && performance.now() < deadline) return;
        controller.abort();
        return { ok: false, error: writing ? 'Indeterminate' : disposed() ? 'Disposed' : 'Unavailable' };
      };
      const stoppedBeforeDecode = interrupted();
      if (stoppedBeforeDecode) return stoppedBeforeDecode;
      let result: Result<Output>;
      try {
        result = decode(reply, request);
      } catch {
        result = { ok: false, error: writing ? 'Indeterminate' : 'InvalidReply' };
      }
      // Synchronous validation can cross the deadline or reenter dispose().
      // Keep cancellation active through the handoff microtask and resolve
      // the public promise directly after the last check.
      await Promise.resolve();
      const stoppedAfterDecode = interrupted();
      if (!stoppedAfterDecode) return result;
      if (result.ok && typeof result.value === 'object') clear.call(result.value.bytes, 0);
      return stoppedAfterDecode;
    } catch {
      if (writing) return { ok: false, error: 'Indeterminate' };
      return { ok: false, error: disposed() ? 'Disposed' : 'Unavailable' };
    } finally {
      clearTimeout(timer);
      cancelPending = undefined;
      busy = false;
      if (bytes && lengthOf.call(bytes)) clear.call(bytes, 0);
    }
  }

  return Object.freeze({
    read(record: string): Promise<Result<Snapshot>> {
      return invoke({ action: 'read', record });
    },
    write(record: string, bytes: Uint8Array, expected: string | null): Promise<Result<void>> {
      return invoke({ action: 'write', record, bytes, expected });
    },
    writeTracked(record: string, bytes: Uint8Array, expected: string | null, operation: string): Promise<Result<void>> {
      return invoke({ action: 'writeTracked', record, bytes, expected, operation });
    },
    receipt(record: string, operation: string): Promise<Result<string>> {
      return invoke({ action: 'receipt', record, operation });
    },
    dispose() {
      session = undefined;
      cancelPending?.();
    }
  });
}
