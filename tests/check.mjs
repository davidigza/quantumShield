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
  let ciphertext;
  try {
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
      // A malformed frame must fail before asking the host for randomness.
      for (let n = 0; n < pk.length; n++) {
        fails(() => kem.encapsulate(pk.subarray(0, n)), '1184');
      }
      require(attempts === 0);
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
    const packet = kem.encapsulate(pk);
    ciphertext = packet.ciphertext;
    const sharedSecret = packet.sharedSecret;
    let received, rejected, repeated;
    try {
      require(pk.length === 1184 && ciphertext.length === 1088 && sharedSecret.length === 32);
      received = key.decapsulate(ciphertext);
      require(eq(received, sharedSecret));
      const second = kem.encapsulate(pk);
      second.sharedSecret.fill(0);
      require(!eq(second.ciphertext, ciphertext));
      ciphertext[0] ^= 1;
      rejected = key.decapsulate(ciphertext);
      repeated = key.decapsulate(ciphertext);
      require(!eq(rejected, sharedSecret) && eq(rejected, repeated));
    } finally {
      sharedSecret.fill(0);
      received?.fill(0);
      rejected?.fill(0);
      repeated?.fill(0);
    }
    for (const n of [0,1087,1089,1183,1185]) {
      fails(() => key.decapsulate(new Uint8Array(n)),'1088');
      fails(() => kem.encapsulate(new Uint8Array(n)),'1184');
    }
    for (const [bytes, valid] of vectors) {
      const run = () => kem.encapsulate(Uint8Array.from(bytes));
      if (valid) run().sharedSecret.fill(0);
      else fails(run,'Invalid public key');
    }
  } finally {
    key.dispose();
  }
  key.dispose();
  fails(() => key.publicKey(),'disposed');
  fails(() => key.decapsulate(ciphertext),'disposed');
}

export async function lifecycle(kem) {
  await scopedFrames(kem);
  await sharedKeySchedules(kem);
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
    let recovered;
    try {
      recovered = key.decapsulate(result.ciphertext);
      require(recovered.every((b,i) => result.sharedSecret[i] === b));
    } finally {
      result.sharedSecret.fill(0);
      recovered?.fill(0);
    }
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

// Enumerate 6 settlement orders × 4 disposal positions × 8 rejection masks.
// Only the schedule is deterministic. Use the SDK's normal entropy source.
async function sharedKeySchedules(kem) {
  const orders = [[0,1,2], [0,2,1], [1,0,2], [1,2,0], [2,0,1], [2,1,0]];
  for (const order of orders) for (let disposeAt = 0; disposeAt <= 3; disposeAt++) {
    for (let mask = 0; mask < 8; mask++) {
      const key = kem.generateKeyPair();
      const slots = [];
      function expect(ok) {
        if (!ok) throw Error(`Shared key lifecycle failed (${order}, ${disposeAt}, ${mask})`);
      }
      try {
        const pk = key.publicKey();
        for (const i of order.keys()) {
          const slot = kem.encapsulate(pk);
          slots.push(slot);
          const gate = new Promise(resolve => { slot.release = resolve; });
          const reason = Error('Synthetic callback rejection');
          slot.done = key.withDecapsulation(slot.ciphertext, async view => {
            slot.view = view;
            await gate;
            if (mask & (1 << i)) throw reason;
            return i;
          }).then(value => value === i && !(mask & (1 << i)),
                  error => error === reason && !!(mask & (1 << i)));
        }
        function checkViews() {
          for (const {view, sharedSecret, settled} of slots) {
            expect(view?.byteLength === 32 && sharedSecret.some(Boolean));
            expect(view.every((byte, i) => byte === (settled ? 0 : sharedSecret[i])));
          }
        }
        for (let step = 0; step <= 3; step++) {
          checkViews();
          if (step === disposeAt) {
            key.dispose();
            let invoked = false;
            const rejected = await key.withDecapsulation(slots[0].ciphertext, () => {
              invoked = true;
            }).then(() => false, error => /Key disposed/.test(error.message));
            expect(rejected && !invoked);
            checkViews();
          }
          if (step === 3) break;
          const slot = slots[order[step]];
          slot.release();
          expect(await slot.done);
          slot.settled = true;
        }
      } finally {
        for (const slot of slots) {
          slot.release();
          slot.sharedSecret.fill(0);
        }
        await Promise.allSettled(slots.map(slot => slot.done));
        key.dispose();
      }
    }
  }
}


// Match the native truncation sweep on scoped, nonzero-offset SDK inputs.
async function scopedFrames(kem) {
  function frame(bytes) {
    const storage = new Uint8Array(bytes.length + 7).fill(0xa5);
    storage.set(bytes, 3);
    const original = storage.slice();
    return {
      view: storage.subarray(3, 3 + bytes.length),
      check() {
        if (storage.byteLength !== original.byteLength ||
            !original.every((byte, i) => byte === storage[i])) {
          throw Error('SDK changed a caller-owned frame');
        }
      }
    };
  }
  async function rejectMalformed(view, size, operation) {
    let calls = 0;
    const unexpected = () => { calls++; };
    async function reject(input) {
      try {
        await operation(input, unexpected);
      } catch (error) {
        if (error instanceof TypeError && error.message.includes(String(size)) && calls === 0) return;
        throw Error('Unexpected malformed frame handling');
      }
      throw Error('Malformed frame accepted');
    }
    for (let end = 0; end < size; end++) await reject(view.subarray(0, end));
    await reject(new Uint8Array(view.buffer, view.byteOffset, size + 1));
    await reject(new DataView(view.buffer, view.byteOffset, size));
    await reject(new Uint8ClampedArray(view.buffer, view.byteOffset, size));
    const detached = view.slice();
    structuredClone(detached, {transfer: [detached.buffer]});
    await reject(detached);
  }
  await kem.withKeyPair(async key => {
    const pk = frame(key.publicKey());
    await rejectMalformed(pk.view, 1184, (bytes, use) => kem.withEncapsulation(bytes, use));
    await kem.withEncapsulation(pk.view, async ({ciphertext, sharedSecret}) => {
      const ct = frame(ciphertext);
      await rejectMalformed(ct.view, 1088, (bytes, use) => key.withDecapsulation(bytes, use));
      await key.withDecapsulation(ct.view, secret => {
        if (secret.length !== 32 || !secret.every((byte, i) => byte === sharedSecret[i])) {
          throw Error('Exchange failed after malformed frames');
        }
      });
      ct.check();
    });
    pk.check();
  });
}
