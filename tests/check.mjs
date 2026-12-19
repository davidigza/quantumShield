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
