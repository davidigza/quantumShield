import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { cpus, release, totalmem } from 'node:os';
import { chromium, firefox, webkit } from 'playwright';
import playwright from 'playwright/package.json' with { type: 'json' };
import sdk from '../packages/sdk/package.json' with { type: 'json' };

const settings = { pages: 40, warmupCalls: 1024, batches: 100, callsPerBatch: 128 };
const wasmPath = '/wasm/quantumshield_web_bg.wasm';
const files = new Map([['/', '<!doctype html><title>KEM benchmark</title>']]);
for (const path of ['/index.js', '/wasm/quantumshield_web.js', wasmPath]) {
  files.set(path, readFileSync(new URL('../packages/sdk/dist' + path, import.meta.url)));
}

function distribution(values) {
  if (values.some(value => !Number.isFinite(value) || value < 0)) throw Error('Invalid duration');
  values.sort((a, b) => a - b);
  const rank = p => values[Math.ceil(values.length * p) - 1];
  return { p50: rank(0.5), p95: rank(0.95), zeros: values.filter(v => v === 0).length };
}

// Playwright runs this function in a new page for each initialization sample.
async function sample({ wasmPath, steady, warmupCalls, batches, callsPerBatch }) {
  const start = performance.now();
  const { initializeKem } = await import('/index.js');
  const imported = performance.now();
  const response = await fetch(wasmPath);
  if (!response.ok) throw Error('WASM fetch failed');
  const bytes = new Uint8Array(await response.arrayBuffer());
  const loaded = performance.now();
  const kem = await initializeKem(bytes);
  const ready = performance.now();
  const startup = {
    importMs: imported - start, fetchWasmMs: loaded - imported,
    initializeMs: ready - loaded, totalMs: ready - start
  };

  // Batch calls to reduce the effect of browser clock quantization.
  function measure(operation) {
    for (let i = 0; i < warmupCalls; i++) operation();
    return Array.from({ length: batches }, () => {
      const before = performance.now();
      for (let i = 0; i < callsPerBatch; i++) operation();
      return (performance.now() - before) * 1000 / callsPerBatch;
    });
  }

  const operations = await kem.withKeyPair(async key => {
    const pk = key.publicKey();
    const ct = await kem.withEncapsulation(pk, async ({ ciphertext, sharedSecret }) => {
      await key.withDecapsulation(ciphertext, received => {
        if (pk.length !== 1184 || ciphertext.length !== 1088 ||
            sharedSecret.length !== 32 || received.length !== 32 ||
            !sharedSecret.some(Boolean) || !received.every((b, i) => b === sharedSecret[i])) {
          throw Error('KEM agreement failed');
        }
      });
      return ciphertext;
    });
    if (steady) return {
      keygenUs: measure(() => kem.generateKeyPair().dispose()),
      encapsulateUs: measure(() => kem.encapsulate(pk).sharedSecret.fill(0)),
      decapsulateUs: measure(() => key.decapsulate(ct).fill(0))
    };
  });
  return { startup, operations, isolated: globalThis.crossOriginIsolated };
}

async function run(engine, url) {
  const options = { headless: true };
  if (engine === firefox && process.platform === 'darwin') {
    const home = process.cwd() + '/target/benchmark-home';
    mkdirSync(home + '/Library/Application Support/Firefox/Profiles', { recursive: true });
    mkdirSync(home + '/Library/Caches/Firefox', { recursive: true });
    options.env = { ...process.env, HOME: home, CFFIXED_USER_HOME: home };
  }
  const context = await engine.launchPersistentContext('', options);
  try {
    const samples = [];
    for (let i = 0; i < settings.pages; i++) {
      const page = await context.newPage();
      try {
        await page.goto(url);
        samples.push(await page.evaluate(sample, { ...settings, wasmPath, steady: i === settings.pages - 1 }));
      } finally {
        await page.close();
      }
    }
    const last = samples.at(-1);
    const startup = {};
    for (const phase of Object.keys(last.startup)) {
      startup[phase] = distribution(samples.map(row => row.startup[phase]));
    }
    const steady = {};
    for (const [operation, durations] of Object.entries(last.operations)) {
      steady[operation] = distribution(durations);
    }
    return { engine: engine.name(), version: context.browser().version(),
      crossOriginIsolated: last.isolated, startup, steady };
  } finally {
    await context.close();
  }
}

const server = createServer((req, res) => {
  if (!files.has(req.url)) return res.writeHead(404).end();
  res.writeHead(200, {
    'Content-Type': req.url === '/' ? 'text/html' : req.url === wasmPath ? 'application/wasm' : 'text/javascript',
    'Cache-Control': 'no-store',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Embedder-Policy': 'require-corp'
  });
  res.end(files.get(req.url));
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
try {
  const engines = [];
  for (const engine of [chromium, firefox, webkit]) {
    engines.push(await run(engine, 'http://127.0.0.1:' + server.address().port));
  }
  console.log(JSON.stringify({
    host: { platform: process.platform, release: release(), arch: process.arch,
      cpu: cpus()[0]?.model, memoryBytes: totalmem(), node: process.version },
    playwright: playwright.version, sdk: sdk.version,
    wasmBytes: files.get(wasmPath).length,
    wasmSha256: createHash('sha256').update(files.get(wasmPath)).digest('hex'),
    settings,
    methodology: [
      'Sequential headless engines with Playwright defaults. One persistent context per engine.',
      'Fresh pages, no startup warmup. Loopback HTTP no-store. Engine caches may persist.',
      'Import, fetch WASM bytes and initializeKem(bytes) in sequence. Navigation and launch excluded.',
      'Synthetic agreement checked on each page. Steady state measured on the final page.',
      'Warmup per operation. Keygen includes disposal. Encapsulation reuses the public key with fresh entropy.',
      'Decapsulation repeats one ciphertext. Both secret outputs are cleared in timed calls.',
      'performance.now(), nearest ranks over page durations in ms and per-batch means in us/call. Zero durations retained.'
    ],
    engines
  }, null, 2));
} finally {
  server.close();
}
