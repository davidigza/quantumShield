import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createInterface} from 'node:readline';
import assert from 'node:assert/strict';
import {connect} from 'node:tls';
import {X509Certificate} from 'node:crypto';
import {peerServer,identity} from './loopback.mjs';

const child = spawn('./target/peer',[],{stdio:['pipe','pipe','inherit'],timeout:35000});
const exit = once(child,'close');
let fixture;
const reverse = identity('client.invalid');
try {
  const lines = createInterface({input:child.stdout})[Symbol.asyncIterator]();
  const first = await lines.next();
  assert(!first.done && first.value.length <= 2048);
  let count = 0;
  fixture = await peerServer(() => { count++; return Uint8Array.of(1,2,3,4); },
    Buffer.from(first.value,'base64'));
  child.stdin.end(JSON.stringify({port:fixture.port,certificate:fixture.certificate,
    reverseClient:reverse.cert.toString()}));
  const [port, publicDer] = (await lines.next()).value.split(' ');
  assert(Number.isInteger(+port) && +port > 0 && +port <= 65535);
  const service = new X509Certificate(Buffer.from(publicDer,'base64'));
  const socket = connect({host:'127.0.0.1',port:+port,servername:'reverse.invalid',
    ca:[service.toString()],cert:reverse.cert,key:reverse.key,rejectUnauthorized:true,
    minVersion:'TLSv1.3',maxVersion:'TLSv1.3',ecdhCurve:'X25519MLKEM768'});
  try {
    socket.setTimeout(5000,()=>socket.destroy(Error('Peer deadline')));
    await once(socket,'secureConnect');
    assert(socket.authorized && !socket.isSessionReused());
    assert.equal(socket.getProtocol(),'TLSv1.3');
    assert.equal(socket.getPeerCertificate().fingerprint256,service.fingerprint256);
    assert.equal(socket.getEphemeralKeyInfo().name.toUpperCase(),'X25519MLKEM768');
    socket.write(Buffer.of(1));
    const [response] = await once(socket,'data');
    assert(response.equals(Buffer.of(2)));
  } finally { socket.destroy(); }
  assert.equal((await lines.next()).value,'verified');
  assert.equal((await exit)[0],0);
  assert.equal(count,2);
  console.log('Go and Node verified mutual TLS 1.3 X25519MLKEM768 in both roles, three deliveries and three rejections');
} finally {
  reverse.key.fill(0);
  child.kill();
  await fixture?.close();
}
