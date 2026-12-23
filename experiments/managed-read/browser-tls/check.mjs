import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createInterface} from 'node:readline';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {launch} from '../../../enterprise/web/pipe.mjs';

process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve('../../target/browsers');
const {chromium, firefox, webkit} = await import('playwright');

for (const engine of [chromium,firefox,webkit]) {
  const browser = await launch(engine);
  const server = spawn('./target/browser-tls',[],{stdio:['pipe','pipe','inherit'],timeout:20000});
  const exit = once(server,'close');
  try {
    const lines = createInterface({input:server.stdout})[Symbol.asyncIterator]();
    const port = Number((await lines.next()).value);
    assert(Number.isInteger(port) && port > 0 && port <= 65535);
    const page = await browser.newPage({serviceWorkers:'block',ignoreHTTPSErrors:false});
    const origin = 'https://127.0.0.1:'+port+'/';
    await page.route('**/*', route => route.request().url() === origin ? route.continue() : route.abort());
    let responses = 0;
    page.on('response',()=>responses++);
    await assert.rejects(page.goto(origin,{timeout:10000}), error => {
      console.log(engine.name(), error.message.split('\n')[0].replace(origin,'[loopback]'));
      return error.name !== 'TimeoutError';
    });
    server.stdin.end();
    const stats = JSON.parse((await lines.next()).value);
    assert.equal((await exit)[0],0);
    assert(stats.Hello > 0 && stats.TLS13 === stats.Hello);
    assert.equal(stats.Hybrid,stats.Hello);
    assert.equal(stats.CertificateAlerts,stats.Hello);
    assert.equal(stats.Accepted,0);
    assert.equal(responses,0);
    console.log(engine.name(),browser.version(),stats);
  } finally { server.kill(); await browser.close(); }
}
