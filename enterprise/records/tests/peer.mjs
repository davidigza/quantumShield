// Independent Node/OpenSSL test peer. Only synthetic keys travel on local pipes.
import { readFileSync } from 'node:fs';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const fixture = process.argv[2];
if (!['text', 'min', 'max'].includes(fixture)) throw Error('Unknown test fixture');
const fields = fixture === 'text'
  ? '01'.repeat(16) + '02'.repeat(16) + '000000030000000100000004' + '05'.repeat(16) + '00000006'
  : '000102030405060708090a0b0c0d0e0f' + 'fffefdfcfbfaf9f8f7f6f5f4f3f2f1f0' +
    '80abcdeffedcba9876543210' + '808182838485868788898a8b8c8d8e8f' + 'fe010203';
const binding = Buffer.concat([
  Buffer.from('QuantumShield/records/v1/A256GCM/'), Buffer.from(fields, 'hex')
]);
const aad = wrapped => Buffer.concat([binding, Buffer.from('/content/'), wrapped]);

function open(key, frame, context, expectRejection = false) {
  const cipher = createDecipheriv('aes-256-gcm', key, frame.subarray(0, 12));
  cipher.setAAD(context);
  cipher.setAuthTag(frame.subarray(-16));
  const pending = cipher.update(frame.subarray(12, -16));
  let tail;
  try {
    try {
      tail = cipher.final();
    } catch (error) {
      if (expectRejection) return;
      throw error;
    }
    if (expectRejection) throw Error('Unexpected acceptance of substituted wrapping');
    return Buffer.concat([pending, tail]);
  } finally {
    pending.fill(0);
    tail?.fill(0);
  }
}

function seal(key, nonce, data, context) {
  const cipher = createCipheriv('aes-256-gcm', key, nonce);
  cipher.setAAD(context);
  return Buffer.concat([nonce, cipher.update(data), cipher.final(), cipher.getAuthTag()]);
}

const expected = fixture === 'text' ? Buffer.from('rust to node') :
  fixture === 'min' ? Buffer.from([0]) : Buffer.alloc(1 << 20);
if (fixture === 'max') {
  for (let i = 0; i < expected.length; i++) expected[i] = i & 255;
}
const input = readFileSync(0);
let incoming, second, clear, outgoing;
try {
  if (input.length !== 32 + 120 + 12 + expected.length + 16) throw Error('Unexpected test input');
  const kek = input.subarray(0, 32);
  const wrapped = input.subarray(32, 92);
  const other = input.subarray(92, 152);
  const content = input.subarray(152);
  incoming = open(kek, wrapped, binding);
  second = open(kek, other, binding);
  if (wrapped.equals(other) || !incoming.equals(second)) throw Error('Invalid alternate wrapping');
  clear = open(incoming, content, aad(wrapped));
  if (!clear.equals(expected)) throw Error('Record mismatch');
  open(second, content, aad(other), true);
  outgoing = randomBytes(32);
  // Two distinct test nonces per fresh KEK, disjoint from the Rust counter prefix.
  const reply = seal(kek, Buffer.alloc(12, 0xff), outgoing, binding);
  const alternate = seal(kek, Buffer.alloc(12, 0xfe), outgoing, binding);
  const data = fixture === 'text' ? Buffer.from('node to rust') :
    fixture === 'min' ? Buffer.from([255]) : expected.reverse();
  process.stdout.write(Buffer.concat([
    reply, alternate, seal(outgoing, randomBytes(12), data, aad(reply))
  ]));
} finally {
  input.fill(0);
  incoming?.fill(0);
  second?.fill(0);
  clear?.fill(0);
  outgoing?.fill(0);
}
