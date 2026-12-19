import { initialize } from '../../packages/sdk/dist/index.js';

const field = id => document.getElementById(id);
const status = text => document.querySelector('output').textContent = text;
function encode(bytes) {
  let text = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(text);
}
function decode(value) {
  if (value.length > 22400000) throw Error();
  return Uint8Array.from(atob(value.trim()), c => c.charCodeAt(0));
}
try {
  const { Recipient, encrypt } = await initialize();
  const recipient = new Recipient();
  field('mine').value = encode(recipient.publicKey());
  field('seal').disabled = field('open').disabled = false;
  status('Sesión lista');
  field('seal').onclick = () => {
    try {
      const ct = encrypt(decode(field('key').value), new TextEncoder().encode(field('plain').value));
      field('packet').value = encode(ct);
      status('Mensaje cifrado');
    } catch { status('Revisa la clave pública y el tamaño del mensaje'); }
  };
  field('open').onclick = () => {
    try {
      const bytes = recipient.decrypt(decode(field('packet').value));
      field('plain').value = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      status('Mensaje descifrado');
    } catch { status('Mensaje inválido o clave incorrecta'); }
  };
  for (const button of document.querySelectorAll('[data-copy]')) {
    button.onclick = async () => {
      const value = field(button.dataset.copy).value;
      if (!value) return status('El campo está vacío');
      try { await navigator.clipboard.writeText(value); status('Copiado'); }
      catch { status('Selecciona el texto y cópialo manualmente'); }
    };
  }
} catch { status('No se pudo iniciar WebAssembly. Usa HTTPS o localhost.'); }
