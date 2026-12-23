import { records } from './client.js';

type Reply = {status: string, revision?: string, bytes?: number[], version?: number, prefix?: string};
declare function bankDemo(action: string, data: number[], expected: string | null, operation?: string): Promise<Reply>;

const id = '02'.repeat(16);
const field = document.querySelector('fieldset')!;
const output = document.querySelector('output')!;
const events = document.querySelector('ol')!;
const receipt = document.querySelector<HTMLButtonElement>('#receipt')!;
let revision: string | null = null;
let pending: string | undefined;
let amount = 0;
let identity = 'Owner', service = 'Online', revoked = false;

const client = records(async req => {
  const reply = await bankDemo(req.action, 'bytes' in req ? Array.from(req.bytes) : [],
    'expected' in req ? req.expected : null, 'operation' in req ? req.operation : undefined);
  return reply.bytes ? {...reply, bytes: Uint8Array.from(reply.bytes)} : reply;
});

async function act(action: string): Promise<string> {
  if (action === 'read') {
    const read = await client.read(id);
    if (!read.ok) return read.error;
    revision = read.value.revision;
    const cents = new DataView(read.value.bytes.buffer).getUint32(0);
    read.value.bytes.fill(0);
    return 'Balance ' + cents + ' cents · revision ' + revision;
  }
  if (action === 'receipt' && pending) {
    const result = await client.receipt(id, pending);
    if (!result.ok) return result.error;
    pending = undefined;
    revision = result.value;
    return 'Confirmed revision ' + revision;
  }
  if (action === 'lost' || action === 'save') {
    const bytes = new Uint8Array(4);
    amount += 100;
    new DataView(bytes.buffer).setUint32(0, amount);
    const operation = amount.toString(16).padStart(32, '0');
    const result = action === 'lost' ? await client.writeTracked(id, bytes, revision, operation)
      : await client.write(id, bytes, revision);
    bytes.fill(0);
    if (!result.ok) {
      if (action === 'lost' && result.error === 'Indeterminate') pending = operation;
      return result.error;
    }
  } else {
    const reply = await bankDemo(action, [], null);
    if (reply.status !== 'OK') return reply.status;
    switch (action) {
      case 'reset':
        events.replaceChildren();
        pending = undefined;
        revision = null;
        amount = 0;
        revoked = false;
        identity = 'Owner';
        service = 'Online';
        break;
      case 'guest': identity = 'Guest'; break;
      case 'owner': identity = 'Owner'; break;
      case 'revoke': revoked = true; break;
      case 'offline': service = 'Offline'; break;
      case 'online': service = 'Online'; break;
      case 'inspect': return 'Key ' + reply.version + ' · revision ' + reply.revision + ' · ' + reply.prefix;
      case 'tamper': return 'ERROR: modified copy accepted';
    }
  }
  if (action === 'save' || action === 'rotate') {
    const image = await bankDemo('inspect', [], null);
    if (!image.revision) return 'Refresh required';
    revision = image.revision;
    return 'Saved revision ' + revision;
  }
  return 'OK';
}

for (const button of document.querySelectorAll('button')) {
  button.onclick = async () => {
    if (field.disabled) return;
    field.disabled = true;
    output.value = 'Working…';
    try {
      output.value = await act(button.id);
      document.querySelector('#state')!.textContent = identity + (revoked ? ' · Owner revoked' : '') + ' · ' + service;
      const item = document.createElement('li');
      const outcome = output.value.startsWith('Balance') ? 'OK' : output.value.split(' · ')[0];
      item.textContent = button.textContent + ' · ' + outcome;
      events.prepend(item);
      if (events.childElementCount > 40) events.lastElementChild!.remove();
    } catch {
      output.value = 'Transport error';
    } finally {
      receipt.disabled = !pending;
      for (const name of ['save', 'lost', 'rotate']) document.querySelector<HTMLButtonElement>('#' + name)!.disabled = !!pending;
      field.disabled = false;
    }
  };
}
