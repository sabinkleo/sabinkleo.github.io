import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const dist = resolve(fileURLToPath(new URL('../dist/', import.meta.url)));
const file = resolve(dist, 'n1/recursos/index.html');

test('HTML construído explicita unidade, janela e diferença só com cobertura igual', async () => {
  // A execução deste trecho espera o resultado da promessa antes de atribuir um valor a html.
  const html = await readFile(file, 'utf8');
  assert.match(html, /<h1[^>]*>Lacuna não é zero<\/h1>/);
  assert.match(html, /2026-01-01T12:00:00\.000Z/);
  assert.match(html, /2026-01-01T12:40:00\.000Z/);
  assert.match(html, /data-comparison="comparable"[^>]*>Comparável</);
  assert.match(html, /data-comparison="not-comparable"[^>]*>Não comparável</);
  assert.match(html, /data-reference="12"[^>]*>12 kWh</);
  assert.match(html, /data-observed="10"[^>]*>10 kWh</);
  assert.match(html, /data-observed="3"[^>]*>3 kWh</);
  assert.match(html, /data-unknown-minutes="30"[^>]*>30 min</);
  assert.match(html, /20 min sem leitura e 10 min excluídos por reset/);
  assert.equal((html.match(/Diferença observada: -2 kWh/g) ?? []).length, 1);
  assert.match(html, /Todos os dados são sintéticos/);
  assert.doesNotMatch(html, /economia/i);
});

test('Chromium mostra ambas as coberturas em 320/360 px; sem JS ou dependências externas', async (t) => {
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
  t.after(() => browser.close());
  const origin = 'http://127.0.0.1';
  const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript', '.woff2': 'font/woff2', '.json': 'application/json' };
  for (const width of [320, 360]) {
    // external começa sem itens. Procure um push para descobrir como a lista cresce.
    const external = [];
    const context = await browser.newContext({
      viewport: { width, height: 800 }, javaScriptEnabled: width === 360, serviceWorkers: 'block',
    });
    try {
      await context.route('**/*', async (r) => {
        const url = new URL(r.request().url());
        if (url.origin !== origin) {
          external.push(url.origin);
          return r.abort();
        }
        const target = resolve(dist, '.' + url.pathname + (url.pathname.endsWith('/') ? 'index.html' : ''));
        if (!target.startsWith(dist + sep)) return r.abort();
        try {
          await r.fulfill({ body: await readFile(target), contentType: types[extname(target)] });
        } catch (error) {
          if (error.code !== 'ENOENT') throw error;
          await r.fulfill({ status: 404, body: '' });
        }
      });
      const page = await context.newPage();
      const response = await page.goto(origin + '/n1/recursos/');
      assert.equal(response.status(), 200);
      assert.ok(await page.getByRole('heading', { name: 'Lacuna não é zero' }).isVisible());
      const scenarios = page.getByRole('article');
      assert.equal(await scenarios.count(), 2);
      assert.ok(await scenarios.nth(0).getByText('Comparável', { exact: true }).isVisible());
      assert.ok(await scenarios.nth(1).getByText('Não comparável', { exact: true }).isVisible());
      assert.ok(await scenarios.nth(1).getByText('Sem diferença calculada:', { exact: false }).isVisible());
      assert.equal(await page.getByRole('main').getByRole('button').count(), 0);
      await page.getByRole('link', { name: 'Ver os dois cenários' }).click();
      assert.match(page.url(), /#cenarios$/);
      assert.equal(await page.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth), true, 'overflow em ' + width);
      assert.deepEqual(external, []);
    } finally {
      await context.close();
    }
  }
});
