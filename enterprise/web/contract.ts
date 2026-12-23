import { records, type AuthenticatedTransport } from './client.js';

export async function contract(transport: AuthenticatedTransport, id: string, bytes: Uint8Array) {
  const client = records((request, signal) => {
    const abort: AbortSignal = signal;
    return transport(request, abort);
  }, 15_000);
  // @ts-expect-error Timeout configuration is numeric.
  records(transport, '15000');
  // @ts-expect-error Caller cannot choose a tenant or provider.
  client.read(id, { tenant: 'demo' });
  // @ts-expect-error Caller cannot supply a master key.
  client.write(id, bytes, bytes);
  // @ts-expect-error Blind writes are forbidden.
  client.write(id, bytes);
  await client.write(id, bytes, null);
  // @ts-expect-error A tracked write requires an operation ID.
  client.writeTracked(id, bytes, null);
  // @ts-expect-error A receipt query cannot submit data.
  client.receipt(id, id, bytes);
  const receipt = await client.receipt(id, id);
  if (receipt.ok) {
    const revision: string = receipt.value;
    // @ts-expect-error A receipt is only a revision.
    receipt.value.bytes;
  }
  // @ts-expect-error Session handles stay internal.
  client.session;
  const read = await client.read(id);
  if (read.ok) {
    await client.write(id, bytes, read.value.revision);
    read.value.bytes.fill(0);
  }
  // @ts-expect-error Failed reads cannot expose plaintext.
  else read.value;
  client.dispose();
}
