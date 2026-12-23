// PQ-03. Isolated transport qualification only. No product keys or external traffic.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import { once } from 'node:events';
import { connect, createServer } from 'node:tls';

const group = 'X25519MLKEM768';
const name = 'pq-test.invalid';
const tls13 = {minVersion:'TLSv1.3', maxVersion:'TLSv1.3', ecdhCurve:group};
const { privateKey } = generateKeyPairSync('ec', {namedCurve:'prime256v1'});
const pem = Buffer.from(privateKey.export({format:'pem',type:'pkcs8'}));
const issued = spawnSync('openssl', ['req','-new','-x509','-days','1','-key','/dev/stdin',
  '-subj','/CN='+name,'-addext','subjectAltName=DNS:'+name], {input:pem, timeout:5000});
if (issued.status !== 0) throw Error('Synthetic certificate issuance failed');
const cert = issued.stdout;
let delivered = 0;
const server = createServer({...tls13, key:pem, cert, handshakeTimeout:3000}, socket => {
  socket.setTimeout(3000, () => socket.destroy());
  socket.on('error', () => socket.destroy());
  socket.once('data', data => {
    if (data.length !== 1 || data[0] !== 1) return socket.destroy();
    delivered++;
    socket.end(Buffer.of(2));
  });
});
pem.fill(0);
server.listen(0, '127.0.0.1');
await once(server, 'listening');

async function attempt(options = {}) {
  const socket = connect({...tls13, host:'127.0.0.1', port:server.address().port,
    servername:name, ca:[cert], rejectUnauthorized:true, ...options});
  socket.setTimeout(5000, () => socket.destroy(Error('TLS deadline')));
  try {
    await once(socket, 'secureConnect');
    assert(socket.authorized);
    assert.equal(socket.getProtocol(),'TLSv1.3');
    assert.equal(socket.isSessionReused(), false);
    const info = socket.getEphemeralKeyInfo();
    assert.equal(info?.name?.toUpperCase(),group);
    socket.write(Buffer.of(1));
    const [reply] = await once(socket, 'data');
    assert(reply.equals(Buffer.of(2)));
    return info?.name;
  } finally { socket.destroy(); }
}

try {
  const observed = await attempt();
  await assert.rejects(attempt({servername:'other.invalid'}), {code:'ERR_TLS_CERT_ALTNAME_INVALID'});
  await assert.rejects(attempt({ca:[]}), {code:'DEPTH_ZERO_SELF_SIGNED_CERT'});
  await assert.rejects(attempt({ecdhCurve:'X25519'}), /handshake failure/i);
  await assert.rejects(attempt({minVersion:'TLSv1.2',maxVersion:'TLSv1.2',ecdhCurve:'X25519'}),
    /protocol version/i);
  await attempt();
  assert.equal(delivered, 2);
  console.log(process.version, process.versions.openssl, 'TLS 1.3', observed,
    'two server-authenticated round trips, four rejections');
} finally { server.close(); }
