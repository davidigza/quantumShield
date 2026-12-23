// PQ-14. Synthetic single-record fixture. No persistent credentials or browser keys.
import {bindGrant} from './binding.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { generateKeyPairSync, X509Certificate } from 'node:crypto';
import { once } from 'node:events';
import { createServer, get } from 'node:https';
import { createSecureContext } from 'node:tls';

const group = 'X25519MLKEM768';
const policy = {minVersion:'TLSv1.3', maxVersion:'TLSv1.3', ecdhCurve:group};
const host = '127.0.0.1';
const servername = 'managed.invalid';
const limit = 1 << 20;

// Local OpenSSL issues fresh self-signed P-256 test certificates for each run.
export function identity(name) {
  const {privateKey} = generateKeyPairSync('ec', {namedCurve:'prime256v1'});
  const key = Buffer.from(privateKey.export({format:'pem', type:'pkcs8'}));
  const result = spawnSync('openssl', ['req','-new','-x509','-days','1','-key','/dev/stdin',
    '-subj','/CN='+name,'-addext','subjectAltName=DNS:'+name], {
    input:key, timeout:5000, env:{PATH:process.env.PATH, OPENSSL_CONF:'/dev/null'}
  });
  if (result.status !== 0) throw Error('Synthetic certificate unavailable');
  const cert = result.stdout;
  return {key, cert, fingerprint:new X509Certificate(cert).fingerprint256};
}

function verified(socket, peer) {
  return socket.authorized && !socket.isSessionReused() && socket.getProtocol() === 'TLSv1.3'
    && socket.getPeerCertificate()?.fingerprint256 === peer.fingerprint;
}

async function setup(produce, test = false, peer, checkpoint) {
  const service = identity(servername);
  const user = peer ?? identity('client.invalid');
  const alternate = checkpoint?.binding ? identity('alternate.invalid') : null;
  const authorized = alternate
    ? bindGrant(user.fingerprint,checkpoint.grant,checkpoint.binding.enrollment,checkpoint.binding.current)
    : fingerprint => fingerprint === user.fingerprint;
  let rejectedPeers = 0;
  let revoked = false;
  const server = createServer({...policy, key:service.key, cert:service.cert, ca:alternate ? [user.cert,alternate.cert] : [user.cert],
    requestCert:true, rejectUnauthorized:true, handshakeTimeout:5000}, (req,res) => {
    res.setHeader('Cache-Control','no-store');
    const fingerprint = req.socket.getPeerCertificate()?.fingerprint256;
    if (revoked || req.method !== 'GET' || req.url !== '/' ||
        !(verified(req.socket,user) || (alternate && verified(req.socket,alternate)))) {
      return res.writeHead(403).end();
    }
    function dispatch(bytes) {
      if (revoked || !authorized(fingerprint) || !(bytes instanceof Uint8Array) || !bytes.length || bytes.length > limit) {
        throw Error('Delivery refused');
      }
      res.writeHead(200, {'Content-Type':'application/octet-stream','Content-Length':bytes.length});
      res.once('close', () => bytes.fill(0));
      res.end(bytes);
    }
    try {
      if (!authorized(fingerprint)) {
        rejectedPeers++;
        return res.writeHead(403).end();
      }
      if (checkpoint) {
        if (!checkpoint.store.serve(checkpoint.grant,produce,dispatch)) res.writeHead(403).end();
      } else {
        dispatch(produce());
      }
    } catch {
      if (res.headersSent) res.destroy();
      else res.writeHead(503).end();
    }
  });
  server.setTimeout(5000, socket => socket.destroy());
  const client = (overrides = {}) => createSecureContext({...policy, cert:user.cert, key:user.key,
    ca:[service.cert], ...overrides});
  const valid = peer ? null : client();
  const invalid = test ? [client({ca:[user.cert]}), client({cert:service.cert,key:service.key}),
    client({ecdhCurve:'X25519'})] : [];
  const other = alternate && client({cert:alternate.cert,key:alternate.key});
  alternate?.key.fill(0);
  service.key.fill(0);
  user.key?.fill(0);
  server.listen(0,host);
  await once(server,'listening');
  const port = server.address().port;

  function read(secureContext, signal) {
    return new Promise((resolve,reject) => {
      let owned;
      const deny = () => {
        owned?.fill(0);
        reject(Error('Managed read unavailable'));
      };
      const request = get({host,port,servername,secureContext,agent:false,signal,
        rejectUnauthorized:true}, res => {
        res.on('error', deny);
        const socket = res.socket;
        const size = Number(res.headers['content-length']);
        if (!verified(socket,service) || socket.getEphemeralKeyInfo()?.name?.toUpperCase() !== group ||
            revoked || res.statusCode !== 200 || res.headers['content-type'] !== 'application/octet-stream' ||
            !Number.isSafeInteger(size) || size < 1 || size > limit) {
          res.destroy();
          return deny();
        }
        const output = owned = new Uint8Array(size);
        let offset = 0;
        res.on('data', chunk => {
          if (chunk.length > size-offset) return res.destroy(Error('Oversized response'));
          output.set(chunk,offset);
          offset += chunk.length;
        });
        res.on('end', () => {
          if (!revoked && !signal?.aborted && res.complete && offset === size) {
            owned = undefined;
            resolve(output);
          }
          else deny();
        });
      });
      request.once('error',deny);
      request.setTimeout(5000, () => request.destroy(Error('Timeout')));
    });
  }
  return {
    ...(peer ? {port, certificate:service.cert.toString()} : {fetchBytes:signal => read(valid,signal)}),
    ...(other && {otherRead:()=>read(other),rejectedPeers:()=>rejectedPeers}),
    revoke: () => { revoked = true; },
    close: () => new Promise(resolve => {
      revoked = true;
      server.close(resolve);
      server.closeAllConnections();
    }),
    ...(test && {invalid:invalid.map(ctx => () => read(ctx))})
  };
}

// The independent client supplies only its public certificate over a local pipe.
export function peerServer(produce, cert) {
  const x509 = new X509Certificate(cert);
  return setup(produce,false,{cert:x509.toString(),fingerprint:x509.fingerprint256});
}

// The scope and grant are pinned by the synthetic host for its sole enrolled peer.
export function managedLoopback(produce, store, grant) {
  if (!store || !grant) throw Error('Missing host authority');
  return setup(produce,false,undefined,{store,grant:Object.freeze({...grant})});
}

// Two transport-trusted clients, only one enrolled for the supplied resource.
export function boundLoopback(produce, store, grant, enrollment, current) {
  return setup(produce,false,undefined,{store,grant:Object.freeze({...grant}),binding:{enrollment,current}});
}

export function loopback(produce) { return setup(produce); }

if (import.meta.main) {
  let calls = 0;
  let length = 4;
  const fixture = await setup(() => { calls++; return new Uint8Array(length).fill(7); },true);
  try {
    assert.deepEqual(await fixture.fetchBytes(),Uint8Array.of(7,7,7,7));
    for (const attempt of fixture.invalid) await assert.rejects(attempt(),/unavailable/);
    await assert.rejects(fixture.fetchBytes(AbortSignal.abort()));
    assert.equal(calls,1);
    length = limit + 1;
    await assert.rejects(fixture.fetchBytes(),/unavailable/);
    length = limit;
    assert.equal((await fixture.fetchBytes()).length,limit);
    fixture.revoke();
    await assert.rejects(fixture.fetchBytes(),/unavailable/);
    assert.equal(calls,3);
    console.log(process.version, process.versions.openssl, group, 'mutual TLS and denial checks passed');
  } finally { await fixture.close(); }
}
