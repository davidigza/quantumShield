export async function verify(module: {base64:string,digest:string}) {
  const bytes = Uint8Array.from(atob(module.base64),c=>c.charCodeAt(0));
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  if (Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('') !== module.digest) {
    throw Error('Unexpected QuantumShield WASM');
  }
  return bytes;
}
