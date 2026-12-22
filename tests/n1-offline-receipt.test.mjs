import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const html = await readFile(new URL('../n1/visao/index.html', import.meta.url));
const styles = new Map(await Promise.all(['site-shell.css', 'vl-nav.css', 'vl-tokens.css'].map(async (name) => [
  '/assets/' + name,
  await readFile(new URL('../assets/' + name, import.meta.url)),
])));

test('treino N1 roda sem requisitar CDN e exporta as duas conferências', async (t) => {
  const server = createServer((req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (path === '/n1/visao/') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(html);
    } else if (styles.has(path)) {
      res.writeHead(200, { 'content-type': 'text/css; charset=utf-8' });
      res.end(styles.get(path));
    } else {
      res.writeHead(404).end();
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
  const external = [];
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (new URL(url).origin === origin) return route.continue();
    external.push(url);
    return route.abort();
  });
  await page.goto(origin + '/n1/visao/?treino=endereco');
  const buttons = page.locator('[data-etiqueta]');
  assert.equal(await buttons.count(), 3);
  for (const i of [0, 1, 2]) await buttons.nth(i).click();
  assert.match(await page.locator('#practice-result').textContent(), /Treino concluído/);
  const downloadPromise = page.waitForEvent('download');
  await page.locator('#export').click();
  const download = await downloadPromise;
  assert.equal(download.suggestedFilename(), 'treino-endereco-n1.csv');
  const csv = await readFile(await download.path(), 'utf8');
  assert.deepEqual(csv.match(/"LOCAL_(?:OK|DIVERGENTE)"/g), ['"LOCAL_OK"', '"LOCAL_DIVERGENTE"']);
  assert.deepEqual(external, []);
  if (process.env.N1_ARTIFACT_DIR) {
    const dir = process.env.N1_ARTIFACT_DIR;
    await writeFile(join(dir, download.suggestedFilename()), csv);
    await page.screenshot({ path: join(dir, 'treino-endereco-n1.png'), fullPage: true });
  }
});
