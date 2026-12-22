import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const route = resolve(dist, 'n1/confiabilidade/index.html');

test('HTML construído diferencia medição de lacuna e não melhora a disponibilidade por inferência', async () => {
  const html = await readFile(route, 'utf8');
  assert.match(html, /<h1[^>]*>Sem evidência não é aprovado<\/h1>/);
  assert.match(html, /data-case="?complete"?[^>]*data-coverage="?COMPLETE"?/);
  assert.match(html, /data-case="?partial"?[^>]*data-coverage="?PARTIAL"?/);
  assert.match(html, /data-lost="?10"?[^>]*>10 min/);
  assert.match(html, /data-lost="?5"?[^>]*>5 min/);
  assert.match(html, /data-gap="?15"?[^>]*>15 min/);
  assert.match(html, /data-mttr="?10"?[^>]*>10 min/);
  assert.match(html, /data-mttr="?unknown"?[^>]*>Sem evidência/);
  assert.match(html, /Reparos censurados não entram no MTTR/);
  assert.match(html, /as janelas têm coberturas diferentes/);
  assert.match(html, /45 de 55 min/);
  assert.match(html, /35 de 40 min/);
});

test('HTML construído conserva reprovação e estado sem evidência distintos, sem exposição de fixture', async () => {
  const html = await readFile(route, 'utf8');
  assert.match(html, /data-inspection="?FAIL"?[^>]*>Inspeção reprovada/);
  assert.match(html, /data-inspection="?UNKNOWN"?[^>]*>Inspeção sem evidência/);
  assert.match(html, /não autoriza ação física nem libera item/);
  assert.match(html, /não demonstra causa/);
  assert.doesNotMatch(html, /FICT-(?:ITEM|EVENT|PROOF|FAIL)/);
  assert.equal(await stat(resolve(dist, 'n1/bancada/index.html')).then(x => x.size > 0), true);
  for (const tag of html.match(/<(?:script|img|iframe)\b[^>]*>/gi) ?? []) {
    assert.doesNotMatch(tag, /\bsrc\s*=\s*["']?(?:https?:)?\/\//i);
  }
});

test('Chromium a 320/360 px mostra os estados sem overflow e sem requisições externas', async (t) => {
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
  t.after(() => browser.close());
  const origin = 'http://127.0.0.1';
  const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript', '.woff2': 'font/woff2', '.json': 'application/json' };
  const external = [];
  for (const width of [320, 360]) {
    const context = await browser.newContext({
      viewport: { width, height: 800 }, javaScriptEnabled: width === 360, serviceWorkers: 'block',
    });
    try {
      await context.route('**/*', async (r) => {
        const url = new URL(r.request().url());
        if (url.origin !== origin) { external.push(url.origin); return r.abort(); }
        const target = resolve(dist, '.' + url.pathname + (url.pathname.endsWith('/') ? 'index.html' : ''));
        if (!target.startsWith(dist)) return r.abort();
        try {
          await r.fulfill({ body: await readFile(target), contentType: types[extname(target)] });
        } catch (error) {
          if (error.code !== 'ENOENT') throw error;
          await r.fulfill({ status: 404, body: '' });
        }
      });
      const page = await context.newPage();
      await page.goto(origin + '/n1/confiabilidade/');
      assert.ok(await page.getByRole('heading', { name: 'Sem evidência não é aprovado' }).isVisible());
      assert.equal(await page.getByRole('article').count(), 2);
      assert.ok(await page.getByText('Inspeção reprovada', { exact: true }).isVisible());
      assert.ok(await page.getByText('Inspeção sem evidência', { exact: true }).isVisible());
      await page.getByRole('link', { name: 'Ver os dois cenários' }).click();
      assert.match(page.url(), /#cenarios$/);
      assert.equal(await page.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth), true, 'overflow em ' + width);
    } finally {
      await context.close();
    }
  }
  assert.deepEqual(external, []);
});
