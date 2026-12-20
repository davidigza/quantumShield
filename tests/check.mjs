// Runs unchanged in Node, browser and a module worker.
export function check(kem, vectors) {
  function require(ok) { if (!ok) throw Error('KEM invariant failed'); }
  function fails(callback, reason) {
    try { callback(); } catch (error) {
      require(error.message.includes(reason));
      return;
    }
    throw Error('Missing rejection');
  }
  const eq = (a,b) => a.length === b.length && a.every((v,i) => v === b[i]);
  const key = kem.generateKeyPair();
  const pk = key.publicKey();

  // Inject a host failure only for these synchronous calls in the current realm.
  const provider = globalThis.crypto;
  const own = Object.getOwnPropertyDescriptor(provider, 'getRandomValues');
  let attempts = 0;
  Object.defineProperty(provider, 'getRandomValues', {
    configurable: true,
    value() {
      attempts++;
      throw new DOMException('Test entropy failure', 'OperationError');
    }
  });
  try {
    fails(() => kem.generateKeyPair(), 'Entropy unavailable');
    require(attempts > 0);
    const before = attempts;
    fails(() => kem.encapsulate(pk), 'Entropy unavailable');
    require(attempts > before);
  } finally {
    if (own) Object.defineProperty(provider, 'getRandomValues', own);
    else delete provider.getRandomValues;
  }
  // Both operations must recover on this same instance after restoration.
  const fresh = kem.generateKeyPair();
  try { require(!eq(pk, fresh.publicKey())); }
  finally { fresh.dispose(); }
  const { ciphertext, sharedSecret } = kem.encapsulate(pk);
  require(pk.length === 1184 && ciphertext.length === 1088 && sharedSecret.length === 32);
  require(eq(key.decapsulate(ciphertext),sharedSecret));
  require(!eq(kem.encapsulate(pk).ciphertext, ciphertext));
  ciphertext[0] ^= 1;
  const rejected = key.decapsulate(ciphertext);
  require(!eq(rejected,sharedSecret) && eq(rejected,key.decapsulate(ciphertext)));
  for (const n of [0,1087,1089,1183,1185]) {
    fails(() => key.decapsulate(new Uint8Array(n)),'1088');
    fails(() => kem.encapsulate(new Uint8Array(n)),'1184');
  }
  for (const [bytes, valid] of vectors) {
    const run = () => kem.encapsulate(Uint8Array.from(bytes));
    if (valid) run();
    else fails(run,'Invalid public key');
  }
  key.dispose();
  key.dispose();
  fails(() => key.publicKey(),'disposed');
  fails(() => key.decapsulate(ciphertext),'disposed');
}

export async function lifecycle(kem) {
  function require(ok) { if (!ok) throw Error('Lifecycle invariant failed'); }
  function fails(callback, pattern) {
    try { callback(); } catch (error) {
      require(pattern.test(error.message));
      return;
    }
    throw Error('Missing rejection');
  }
  // ADR 2 requires cleanup of the original resources, even after field replacement.
  for (const settle of ['resolve', 'reject', 'throwing getter']) {
    const sentinel = Error('Synthetic thenable rejection');
    const replacement = new Uint8Array(32).fill(7);
    let held, outbound, inbound;
    try {
      const result = await kem.withKeyPair(key => {
        held = key;
        key.dispose = () => { throw Error('Replacement disposer called'); };
        return kem.withEncapsulation(key.publicKey(), packet => {
          outbound = packet.sharedSecret;
          packet.sharedSecret = replacement;
          return key.withDecapsulation(packet.ciphertext, secret => {
            inbound = secret;
            if (settle === 'throwing getter') return { get then() { throw sentinel; } };
            return {
              then(resolve, reject) {
                try {
                  require(key.publicKey().length === 1184);
                  require(outbound.some(Boolean) && outbound.every((b,i) => secret[i] === b));
                  if (settle === 'reject') reject(sentinel);
                  else resolve(42);
                } catch (error) { reject(error); }
              }
            };
          });
        });
      });
      require(settle === 'resolve' && result === 42);
    } catch (error) {
      require(settle !== 'resolve' && error === sentinel);
    }
    for (const bytes of [inbound, outbound]) {
      require(bytes.byteLength === 32 && bytes.every(b => b === 0));
    }
    require(replacement.every(b => b === 7));
    fails(() => held.publicKey(), /disposed/);
  }
  await kem.withKeyPair(async key => {
    key.dispose();
    await Promise.resolve();
    fails(() => key.publicKey(), /disposed/);
  });
  for (const mode of ['success','throw','reject']) {
    const sentinel = Error('callback failure');
    let held, sent, received;
    try {
      const value = await kem.withKeyPair(async key => {
        held = key;
        return kem.withEncapsulation(key.publicKey(), ({ciphertext, sharedSecret}) => {
          sent = sharedSecret;
          return key.withDecapsulation(ciphertext, secret => {
            received = secret;
            if (mode === 'throw') throw sentinel;
            return Promise.resolve().then(() => {
              require(sent.some(Boolean) && sent.every((b,i) => secret[i] === b));
              if (mode === 'reject') throw sentinel;
              return 42;
            });
          });
        });
      });
      require(value === 42 && mode === 'success');
    } catch (error) {
      require(error === sentinel && mode !== 'success');
    }
    require(sent.every(b => b === 0) && received.every(b => b === 0));
    fails(() => held.publicKey(), /disposed/);
  }
  await kem.withKeyPair(key => {
    const pk = key.publicKey();
    const wrong = new Uint8Array(1185);
    Object.defineProperty(wrong,'byteLength',{value:1184});
    for (const input of [wrong, null, {}, new Uint16Array(592), new DataView(pk.buffer),
                         new Uint8Array(1024 * 1024), new Proxy(pk,{})]) {
      fails(() => kem.encapsulate(input), /1184/);
    }
    const sliced = new Uint8Array(1200);
    sliced.set(pk,8);
    const view = sliced.subarray(8,1192);
    Object.defineProperty(view,'length',{get(){ throw Error('Unexpected length getter'); }});
    const result = kem.encapsulate(view);
    const recovered = key.decapsulate(result.ciphertext);
    require(recovered.every((b,i) => result.sharedSecret[i] === b));
    result.sharedSecret.fill(0);
    recovered.fill(0);
    const detached = new Uint8Array(1088);
    structuredClone(detached, {transfer:[detached.buffer]});
    fails(() => key.decapsulate(detached), /1088/);
  });
  // Each key remains live while other callbacks suspend and resume.
  await Promise.all(Array.from({length:16}, () => kem.withKeyPair(async key => {
    await Promise.resolve();
    await kem.withEncapsulation(key.publicKey(), async ({ciphertext,sharedSecret}) => {
      await Promise.resolve();
      await key.withDecapsulation(ciphertext, secret => {
        require(sharedSecret.every((b,i) => secret[i] === b));
      });
    });
  })));
}
