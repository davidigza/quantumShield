import { chromium } from 'playwright';
import { preview } from 'vite';
import assert from 'node:assert/strict';

const server = await preview({root:'apps/web', preview:{host:'127.0.0.1', port:0}});
let browser;
try {
  browser = await chromium.launch({ channel: 'chrome' });
  const [a,b] = await Promise.all([browser.newPage(),browser.newPage()]);
  for (const page of [a,b]) {
    page.setDefaultTimeout(5000);
    page.on('pageerror', console.error);
    await page.goto(server.resolvedUrls.local[0]);
    await page.getByText('Sesión lista').waitFor();
  }
  const key = await a.inputValue('#mine');
  assert.equal(Buffer.from(key,'base64').length,1184);
  await b.fill('#key', key);
  const msg = '¡Prueba! 🔒';
  await b.fill('#plain', msg);
  await b.click('#seal');
  const packet = await b.inputValue('#packet');
  assert.ok(packet.length > 1400);
  await b.click('#open');
  await b.getByText('Mensaje inválido o clave incorrecta').waitFor();
  await a.fill('#packet', packet);
  await a.click('#open');
  assert.equal(await a.inputValue('#plain'),msg);
  const edited = Buffer.from(packet,'base64');
  edited[edited.length-1] ^= 1;
  await a.fill('#packet', edited.toString('base64'));
  await a.click('#open');
  await a.getByText('Mensaje inválido o clave incorrecta').waitFor();
  await a.reload();
  await a.getByText('Sesión lista').waitFor();
  assert.notEqual(await a.inputValue('#mine'), key);
  await a.fill('#packet', packet);
  await a.click('#open');
  await a.getByText('Mensaje inválido o clave incorrecta').waitFor();
  console.log('Chrome OK · intercambio, clave incorrecta, manipulación y recarga');
} finally {
  await browser?.close();
  await server.close();
}
