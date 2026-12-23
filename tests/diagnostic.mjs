import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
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

// Use the same CLI as the owner after a device run. A broken validator or
// missing build must never count as a correctly rejected negative case.
const archive = process.env.SDK_ARCHIVE ?? `dist/quantumshield-sdk-${version}.tgz`;
assert.equal(createHash('sha256').update(readFileSync(archive)).digest('hex'), archiveSha256);

async function downloadedReport(download, expected, rejection) {
  assert.equal(download.suggestedFilename(), 'quantumshield.json');
  const path = await download.path();
  const exported = JSON.parse(readFileSync(path, 'utf8'));
  assert(isDeepStrictEqual(exported, expected), 'Unexpected exported JSON');
  const result = spawnSync('python3', ['-B', 'scripts/diagnostic.py', archive, '--report', path],
    { encoding: 'utf8', timeout: 15000 });
  if (result.error) throw result.error;
  if (rejection) {
    assert.equal(result.status, 1, 'Expected report rejection');
    assert(result.stderr.trimEnd().endsWith('ValueError: ' + rejection), 'Unexpected validator failure');
  } else {
    assert.equal(result.status, 0, 'Valid report rejected');
  }
}

async function exercise(context, scenario) {
  const base = scenario === 'complete build' ? origin : origin + '/checks/' + version;
  const entropyFailure = scenario === 'missing entropy';
  const silent = scenario === 'silent worker';
  const sdkReady = !entropyFailure && !['missing WASM', 'wrong digest'].includes(scenario);
  const expectFailure = !sdkReady || scenario === 'missing worker' || silent;
  let recovering = false;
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
    if (silent && !recovering && path === '/worker.js') {
      return route.fulfill({ contentType: 'text/javascript', body: 'self.onmessage = () => {};' });
    }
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
  if (entropyFailure) {
    await page.evaluate(() => {
      Object.defineProperty(crypto, 'getRandomValues', {
        configurable: true, value() { throw new Error('Synthetic entropy failure'); }
      });
    });
  }
  await page.locator('#run').click();
  const status = page.locator('#status:is([data-state="pass"],[data-state="fail"])');
  await status.waitFor({ timeout: 20000 });
  assert.equal(await status.getAttribute('data-state'), expectFailure ? 'fail' : 'pass');
  assert.equal(requests.includes(base + wasm), !entropyFailure);
  assert.equal(requests.includes(base + '/worker.js'), sdkReady);
  if (!expectFailure || silent) assert.deepEqual(workers, [base + '/worker.js']);
  if (entropyFailure) {
    assert.equal(workers.length, 0);
    assert(!requests.includes(base + '/sdk/index.js'));
  }

  const prerequisites = ['build', 'secureContext', 'webCrypto', 'wasm'];
  const sdkChecks = ['sdk', 'agreement', 'lengths', 'cleanup'];
  const expected = {
    version, wasmSha256: scenario === 'wrong digest' ? '0'.repeat(64) : wasmSha256, archiveSha256, passed: !expectFailure,
    checks: [
      ...prerequisites.map(name => ({ name, passed: name !== 'webCrypto' || !entropyFailure })),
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
  assert(isDeepStrictEqual(displayed, expected), 'Unexpected diagnostic fields or check results');
  const identityError = 'Unexpected report fields or different SDK build';
  const firstFailure = expected.checks.find(check => !check.passed);
  await downloadedReport(download, expected, scenario === 'wrong digest' ? identityError :
    firstFailure && 'Check failed or missing: ' + firstFailure.name);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
    'Horizontal overflow at phone width');
  if (entropyFailure || silent) {
    recovering = true;
    if (entropyFailure) await page.evaluate(() => { delete crypto.getRandomValues; });
    const previous = await link.getAttribute('href');
    await page.locator('#run').click();
    await status.waitFor({ timeout: 20000 });
    assert.equal(await status.getAttribute('data-state'), 'pass');
    assert.notEqual(await link.getAttribute('href'), previous);
    const [recovered] = await Promise.all([
      page.waitForEvent('download', {timeout: 10000}), link.click()
    ]);
    await downloadedReport(recovered, {
      ...expected, passed: true, checks: expected.checks.map(({name}) => ({name, passed: true}))
    });
  }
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
      await downloadedReport(retryDownload, current, retry === null ? null : identityError);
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
  for (const scenario of ['complete build', 'nested build', 'missing WASM', 'wrong digest', 'missing worker',
                          'missing entropy', 'silent worker']) {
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
