import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {launch} from '../enterprise/web/pipe.mjs';

process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve('target/browsers');
const {chromium,firefox,webkit} = await import('playwright');
const url = pathToFileURL(resolve('dist/quantumshield-demo.html')).href;
for (const engine of [chromium,firefox,webkit]) {
  const browser = await launch(engine);
  try {
    const page = await browser.newPage({offline:true,serviceWorkers:'block'});
    const errors = [];
    page.on('pageerror',e=>errors.push(e.name));
    page.on('request',req=>{ if (req.url()!==url) errors.push('Unexpected request'); });
    await page.goto(url);
    await page.locator('#status[data-state=ready]').waitFor({timeout:5000});
    for (const width of [1280,375]) {
      await page.setViewportSize({width,height:900});
      await page.click('#run');
      await page.locator('#status[data-state=success]').waitFor({timeout:5000});
      assert.equal(await page.textContent('#public-size'),'1184 B');
      assert.equal(await page.textContent('#cipher-size'),'1088 B');
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if (engine===chromium) await page.screenshot({path:'target/browser-demo-'+width+'.png',fullPage:true});
    }
    assert.deepEqual(errors,[]);
    console.log(engine.name(),browser.version(),'offline exchange, repeat and narrow layout passed');
  } finally { await browser.close(); }
}
