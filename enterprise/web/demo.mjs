import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, firefox, webkit } from 'playwright';
import { host, launch } from './pipe.mjs';

const test = process.argv[2] === '--test';
const html = readFileSync('enterprise/web/demo.html', 'utf8');
const moduleURL = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
const client = moduleURL(readFileSync('target/enterprise-web/client.js'));
const panel = moduleURL(readFileSync('target/enterprise-web/demo.js', 'utf8').replace('./client.js', client));
const controls = new Map(Object.entries({
  inspect:5, rotate:6, tamper:7, guest:8, owner:9, revoke:10, offline:11, online:12, reset:13, writeTracked:14
}));

async function scenario(page) {
  async function check(id, pattern) {
    await page.locator('#' + id).click();
    await page.waitForFunction(() => !document.querySelector('fieldset').disabled);
    const result = await page.locator('output').textContent();
    assert.match(result, pattern, id + ' returned ' + result);
    return result;
  }
  await check('read', /^Denied$/);
  await check('save', /^Saved revision 1$/);
  await check('read', /^Balance 100 cents/);
  const first = await check('inspect', /^Key 1 · revision 1 · [0-9a-f]{32}$/);
  await check('tamper', /^Denied$/);
  assert.equal(await check('inspect', /^Key 1/), first);
  await check('rotate', /^Saved revision 2$/);
  const next = await check('inspect', /^Key 2 · revision 2 · [0-9a-f]{32}$/);
  assert.notEqual(first.slice(-32), next.slice(-32));
  await check('read', /^Balance 100 cents/);
  await check('lost', /^Indeterminate$/);
  await check('receipt', /^Confirmed revision 3$/);
  await check('read', /^Balance 200 cents/);
  for (const [deny, restore] of [['guest','owner'], ['offline','online']]) {
    await check(deny, /^OK$/);
    await check('read', /^Denied$/);
    await check(restore, /^OK$/);
    await check('read', /^Balance 200 cents/);
  }
  await check('revoke', /^OK$/);
  await check('read', /^Denied$/);
  await check('save', /^Denied$/);
  await check('reset', /^OK$/);
  await check('read', /^Denied$/);
  await check('save', /^Saved revision 1$/);
}

for (const engine of test ? [chromium, firefox, webkit] : [chromium]) {
  const browser = await launch(engine, test);
  const {child, exit, transport} = host(true);
  try {
    const page = await browser.newPage({offline:true});
    page.setDefaultTimeout(5000);
    const closed = new Promise(resolve => page.once('close', resolve));
    await page.setContent(html);
    let busy = false;
    await page.exposeFunction('bankDemo', async (action, data, expected, operation) => {
      assert(!busy && (controls.has(action) || ['read', 'write', 'receipt'].includes(action)));
      busy = true;
      try {
        return await transport(action, '02'.repeat(16), data, expected, operation, controls.get(action));
      } finally {
        busy = false;
      }
    });
    await page.evaluate(async url => { await import(url); }, panel);
    if (test) {
      await scenario(page);
      console.log(engine.name(), browser.version(), 'offline panel passed');
    } else await closed;
    child.stdin.end();
    assert.equal((await exit)[0], 0);
  } finally {
    child.kill();
    await browser.close();
  }
}
