const labels = {
  build: 'Datos de compilación',
  secureContext: 'Contexto seguro',
  webCrypto: 'Web Crypto',
  wasm: 'WebAssembly',
  sdk: 'Carga del SDK',
  agreement: 'Ocho intercambios',
  lengths: 'Rechazo de tamaños incorrectos',
  cleanup: 'Limpieza de claves y secretos',
  worker: 'Hilo independiente'
};
const run = document.querySelector('#run');
const status = document.querySelector('#status');
const download = document.querySelector('#export');
const report = document.querySelector('#report');
const list = document.querySelector('#checks');

async function bounded(operation) {
  let timer;
  try {
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(reject, 10000);
    });
    return await Promise.race([operation, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

async function metadata() {
  const response = await fetch('./build.json', { cache: 'no-store' });
  if (!response.ok) throw new Error();
  const { version, wasmSha256, archiveSha256 } = await response.json();
  const digest = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
  if (typeof version !== 'string' || !/^\d+\.\d+\.\d+(-[a-z0-9.-]{1,48})?$/.test(version) ||
      !digest(wasmSha256) || !digest(archiveSha256)) throw new Error();
  return { version, wasmSha256, archiveSha256 };
}

async function exchanges(kem) {
  for (let i = 0; i < 8; i++) {
    const agreed = await kem.withKeyPair(key =>
      kem.withEncapsulation(key.publicKey(), ({ ciphertext, sharedSecret }) =>
        key.withDecapsulation(ciphertext, received =>
          received.length === 32 && sharedSecret.length === 32 &&
          received.every((byte, j) => byte === sharedSecret[j])
        )
      )
    );
    if (!agreed) return false;
  }
  return true;
}

async function rejectsLength(operation) {
  try {
    await operation();
    return false;
  } catch (error) {
    return error instanceof TypeError;
  }
}

async function lengths(kem) {
  return kem.withKeyPair(async key => {
    for (const delta of [-1, 1]) {
      const pub = new Uint8Array(1184 + delta);
      const ciphertext = new Uint8Array(1088 + delta);
      if (!await rejectsLength(() => kem.withEncapsulation(pub, () => {})) ||
          !await rejectsLength(() => key.withDecapsulation(ciphertext, () => {}))) return false;
    }
    return true;
  });
}

async function cleanup(kem) {
  const key = kem.generateKeyPair();
  try {
    const sent = await kem.withEncapsulation(key.publicKey(), result => result);
    const received = await key.withDecapsulation(sent.ciphertext, secret => secret);
    const cleared = bytes => bytes.length === 32 && bytes.every(byte => byte === 0);
    if (!cleared(sent.sharedSecret) || !cleared(received)) return false;
  } finally {
    key.dispose();
  }
  try {
    key.publicKey();
    return false;
  } catch {
    return true;
  }
}

// A module import and its initialized WASM can outlive an individual test run.
let loadedBuild;
async function verifiedBytes(expected) {
  const response = await fetch('./sdk/wasm/quantumshield_web_bg.wasm', { cache: 'no-store' });
  if (!response.ok) throw new Error();
  const bytes = new Uint8Array(await response.arrayBuffer());
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const actual = Array.from(digest, b => b.toString(16).padStart(2, '0')).join('');
  if (actual !== expected) throw new Error();
  return bytes;
}

async function workerCheck(bytes) {
  const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  try {
    return await bounded(new Promise(resolve => {
      worker.onmessage = event => resolve(event.data === true);
      worker.onerror = worker.onmessageerror = () => resolve(false);
      worker.postMessage(bytes);
    }));
  } finally {
    worker.terminate();
  }
}

function setStatus(state, message) {
  status.dataset.state = state;
  status.textContent = message;
}

run.addEventListener('click', async () => {
  if (run.disabled) return;
  run.disabled = true;
  if (download.href) URL.revokeObjectURL(download.href);
  download.removeAttribute('href');
  download.hidden = report.hidden = true;
  report.textContent = '';
  list.replaceChildren();
  setStatus('running', 'Comprobando el navegador…');

  const checks = [];
  let build = { version: '', wasmSha256: '', archiveSha256: '' };
  let kem, bytes;
  async function check(name, operation) {
    let passed = false;
    if (operation) {
      try {
        passed = await operation() === true;
      } catch {
        // Keep runtime error details out of the page and export.
      }
    }
    checks.push({ name, passed });
    const row = document.createElement('li');
    const result = document.createElement('b');
    result.textContent = passed ? 'Bien' : operation ? 'Fallo' : 'Omitida';
    if (operation) result.dataset.state = passed ? 'pass' : 'fail';
    row.append(labels[name], result);
    list.append(row);
    return passed;
  }

  const consistent = await check('build', async () => {
    const current = await bounded(metadata());
    if (loadedBuild && (current.version !== loadedBuild.version ||
        current.archiveSha256 !== loadedBuild.archiveSha256 ||
        current.wasmSha256 !== loadedBuild.wasmSha256)) return false;
    build = current;
    return true;
  });
  const secure = await check('secureContext', () => window.isSecureContext);
  const cryptoReady = await check('webCrypto', () => {
    crypto.getRandomValues(new Uint8Array(1));
    return !!crypto.subtle;
  });
  const wasm = await check('wasm', () => typeof WebAssembly.instantiate === 'function');
  const ready = await check('sdk', consistent && secure && cryptoReady && wasm && (async () => {
    bytes = await bounded(verifiedBytes(build.wasmSha256));
    loadedBuild ??= build;
    const sdk = await bounded(import('./sdk/index.js'));
    kem = await bounded(sdk.initializeKem(bytes));
    return !!kem;
  }));
  await check('agreement', ready && (() => exchanges(kem)));
  await check('lengths', ready && (() => lengths(kem)));
  await check('cleanup', ready && (() => cleanup(kem)));
  await check('worker', ready && (() => workerCheck(bytes)));

  const passed = checks.every(check => check.passed);
  report.textContent = JSON.stringify({ ...build, passed, checks }, null, 2);
  report.hidden = false;
  download.href = URL.createObjectURL(new Blob([report.textContent], { type: 'application/json' }));
  download.hidden = false;
  run.textContent = 'Repetir prueba';
  run.disabled = false;
  if (!consistent) {
    setStatus('fail', 'No se pudo confirmar la versión. Recarga la página y comprueba la dirección.');
  } else {
    setStatus(passed ? 'pass' : 'fail', passed ? 'Todas las pruebas correctas' : 'Hay pruebas sin superar');
  }
});
run.disabled = false;
