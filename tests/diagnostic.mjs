import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { chromium, firefox, webkit } from 'playwright';

const origin = 'https://quantumshield.invalid';
const wasm = '/sdk/wasm/quantumshield_web_bg.wasm';
const assets = new Map([
  ['/', 'text/html'],
  ['/style.css', 'text/css'],
  ['/main.js', 'text/javascript'],
  ['/worker.js', 'text/javascript'],
  ['/sdk/index.js', 'text/javascript'],
  ['/sdk/wasm/quantumshield_web.js', 'text/javascript'],
  [wasm, 'application/wasm'],
  ['/build.json', 'application/json'],
].map(([path, contentType]) => [
  path,
  { contentType, body: readFileSync('target/diagnostic' + (path === '/' ? '/index.html' : path)) },
]));

const { version, wasmSha256, archiveSha256 } = JSON.parse(assets.get('/build.json').body);
assert.equal(version, JSON.parse(readFileSync('packages/sdk/package.json')).version);
assert.match(archiveSha256, /^[a-f0-9]{64}$/);
assert.equal(wasmSha256, createHash('sha256').update(assets.get(wasm).body).digest('hex'));

async function exercise(context, scenario) {
  const base = scenario === 'complete build' ? origin : origin + '/checks/' + version;
  const sdkReady = !['missing WASM', 'wrong digest'].includes(scenario);
  const expectFailure = !sdkReady || scenario === 'missing worker';
  const requests = [];
  let unexpected = 0;
  let retry = null;
  await context.route('**/*', route => {
    const request = route.request();
    const url = request.url();
    if (url === origin + '/favicon.ico') return route.fulfill({ status: 404 });
    const path = url.startsWith(base + '/') ? url.slice(base.length) : null;
    if (request.method() !== 'GET' || !assets.has(path)) {
      unexpected++;
      return route.abort();
    }
    requests.push(url);
    if (path === '/build.json' && retry) {
      return retry === 'missing' ? route.fulfill({ status:404 }) : route.fulfill({ json:retry });
    }
    if (scenario === 'wrong digest' && path === '/build.json') {
      return route.fulfill({ json: {version, archiveSha256, wasmSha256: '0'.repeat(64)} });
    }
    if (scenario === 'missing WASM' && path === wasm) return route.fulfill({ status: 404 });
    if (scenario === 'missing worker' && path === '/worker.js') return route.fulfill({ status: 404 });
    return route.fulfill(assets.get(path));
  });
  const page = await context.newPage();
  const workers = [];
  page.on('worker', worker => workers.push(worker.url()));
  await page.goto(base + '/');
  assert.equal(await page.locator('#status').getAttribute('data-state'), 'idle');
  assert.equal(await page.locator('#export').getAttribute('href'), null);
  assert(!requests.includes(base + wasm));
  assert.equal(workers.length, 0);
  await page.locator('#run').click();
  const status = page.locator('#status:is([data-state="pass"],[data-state="fail"])');
  await status.waitFor({ timeout: 20000 });
  assert.equal(await status.getAttribute('data-state'), expectFailure ? 'fail' : 'pass');
  assert(requests.includes(base + wasm));
  assert.equal(requests.includes(base + '/worker.js'), sdkReady);
  if (!expectFailure) assert.deepEqual(workers, [base + '/worker.js']);

  const prerequisites = ['build', 'secureContext', 'webCrypto', 'wasm'];
  const sdkChecks = ['sdk', 'agreement', 'lengths', 'cleanup'];
  const expected = {
    version, wasmSha256: scenario === 'wrong digest' ? '0'.repeat(64) : wasmSha256, archiveSha256, passed: !expectFailure,
    checks: [
      ...prerequisites.map(name => ({ name, passed: true })),
      ...sdkChecks.map(name => ({ name, passed: sdkReady })),
      {name: 'worker', passed: !expectFailure},
    ],
  };
  const link = page.locator('#export');
  await link.waitFor();
  assert.equal(await link.getAttribute('download'), 'quantumshield.json');
  assert.match(await link.getAttribute('href'), /^blob:/);
  // Compare without printing unexpected report data to CI logs.
  const displayed = await page.locator('#report').evaluate(node => JSON.parse(node.textContent));
  const [download] = await Promise.all([
    page.waitForEvent('download', {timeout: 10000}),
    link.click()
  ]);
  assert.equal(download.suggestedFilename(), 'quantumshield.json');
  const exported = JSON.parse(readFileSync(await download.path(), 'utf8'));
  assert(isDeepStrictEqual(displayed, expected), 'Unexpected diagnostic fields or check results');
  assert(isDeepStrictEqual(exported, expected), 'Unexpected exported JSON');
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
    'Horizontal overflow at phone width');
  if (scenario === 'nested build') {
    const original = { version, archiveSha256, wasmSha256 };
    let previous = await link.getAttribute('href');
    for (retry of [{...original, archiveSha256: 'a'.repeat(64)}, {...original, version: '1.2.3'},
                   {...original, wasmSha256: 'b'.repeat(64)}, 'missing', null]) {
      requests.length = 0;
      await page.locator('#run').click();
      await status.waitFor({ timeout: 20000 });
      const current = await page.locator('#report').evaluate(node => JSON.parse(node.textContent));
      assert.equal(current.passed, retry === null, 'Unexpected same-page retry outcome');
      assert.equal(current.checks[0].passed, retry === null);
      assert.equal(requests.includes(base + wasm), retry === null);
      assert.equal(requests.includes(base + '/worker.js'), retry === null);
      if (retry !== null) {
        assert(current.checks.slice(4).every(check => !check.passed));
        assert.equal(current.version + current.archiveSha256 + current.wasmSha256, '');
      } else assert(isDeepStrictEqual(current, expected));
      const [retryDownload] = await Promise.all([
        page.waitForEvent('download', {timeout: 10000}), link.click()
      ]);
      const retryExport = JSON.parse(readFileSync(await retryDownload.path(), 'utf8'));
      assert(isDeepStrictEqual(retryExport, current), 'Stale report after retry');
      const next = await link.getAttribute('href');
      assert.match(next, /^blob:/);
      assert.notEqual(next, previous);
      previous = next;
    }
  }
  assert.equal(unexpected, 0, 'Request outside the diagnostic asset list');
}

for (const engine of [chromium, firefox, webkit]) {
  const options = { viewport: { width: 375, height: 667 } };
  if (engine === firefox && process.platform === 'darwin') {
    const home = process.cwd() + '/target/browser-home';
    mkdirSync(home + '/Library/Application Support/Firefox/Profiles', { recursive: true });
    mkdirSync(home + '/Library/Caches/Firefox', { recursive: true });
    options.env = { ...process.env, HOME: home, CFFIXED_USER_HOME: home };
  }
  for (const scenario of ['complete build', 'nested build', 'missing WASM', 'wrong digest', 'missing worker']) {
    const context = await engine.launchPersistentContext('', options);
    try {
      await exercise(context, scenario);
      console.log(engine.name(), scenario, 'OK');
    } catch (error) {
      console.error(engine.name(), scenario, error);
      process.exitCode = 1;
    } finally {
      await context.close();
    }
  }
}
