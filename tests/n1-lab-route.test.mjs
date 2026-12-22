import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { runLab } from '../tools/senai/lab-runner.mjs';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const route = resolve(dist, 'n1/bancada/index.html');

test('built route shows both decisions, the same totals, and no release claim or raw IDs', async () => {
  const html = await readFile(route, 'utf8');
  assert.match(html, /<h1[^>]*>Total certo não basta<\/h1>/);
  assert.match(html, /<h2[^>]*>Conferência de expedição<\/h2>/);
  for (const id of ['divergent', 'matched']) {
    const expected = runLab(id).stages.dispatchCheck;
    const section = html.match(new RegExp('<article[^>]*data-scenario="?' + id + '"?[^>]*>[\\s\\S]*?<\\/article>'))?.[0];
    assert.ok(section?.includes(expected.status), id);
    for (const [metric, number] of [['receipt-count', expected.receiptCount], ['replayed-receipts', expected.replayedReceipts]]) {
      assert.match(section, new RegExp('data-count="?' + metric + '"?[^>]*data-value="?' + number + '"?'));
    }
    for (const [metric, number] of [['planned', expected.planned], ['counted', expected.counted]]) {
      assert.match(section, new RegExp('data-count="?' + metric + '"?[^>]*data-value="?' + number + '"?'));
    }
  }
  assert.match(html, /Conferência bloqueada/);
  assert.match(html, /Contagem confere/);
  assert.match(html, /não liberou pedidos nem confirmou saída física/);
  assert.match(html, /Dados fictícios/);
  assert.doesNotMatch(html, /DEMO-(?:SKU|MOVE|ORDER|PACK|LOT|CLAIM|LOAD|POS)/);
  for (const tag of html.match(/<(?:script|img|iframe)\b[^>]*>/gi) ?? []) {
    assert.doesNotMatch(tag, /\bsrc\s*=\s*["']?(?:https?:)?\/\//i);
  }
});

test('built route labels unknown positions separately and leaves both legacy routes intact', async () => {
  const html = await readFile(route, 'utf8');
  const { buckets } = runLab().stages.storageCapacity;
  assert.match(html, new RegExp('data-free="?' + buckets.allocatable + '"?'));
  assert.match(html, new RegExp('data-unknown="?' + buckets.unknown + '"?'));
  assert.match(html, /Posição sem confirmação não é posição livre/);
  assert.match(html, /Não há conversão de posição física em peça/);
  for (const filename of ['n1/index.html', 'n1/visao/index.html']) {
    assert.ok((await stat(resolve(dist, filename))).size);
  }
});

test('Chromium sees both states at 320/360 without JavaScript, overflow or external requests', async (t) => {
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
  t.after(() => browser.close());
  const external = [];
  const origin = 'http://127.0.0.1';
  const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.woff2': 'font/woff2' };
  for (const width of [320, 360]) {
    const context = await browser.newContext({ viewport: { width, height: 800 }, javaScriptEnabled: false, serviceWorkers: 'block' });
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
      await page.goto(origin + '/n1/bancada/');
      assert.ok(await page.getByRole('heading', { name: 'Total certo não basta' }).isVisible());
      assert.ok(await page.getByText('Conferência bloqueada', { exact: true }).isVisible());
      assert.ok(await page.getByText('Contagem confere', { exact: true }).isVisible());
      for (const [scenario, expectedStatus, shortage, surplus] of [
        ['divergent', 'BLOCKED_DIVERGENCE', 1, 1],
        ['matched', 'COUNTS_MATCH_ONLY', 0, 0],
      ]) {
        const article = page.locator(`article[data-scenario="${scenario}"]`);
        assert.equal(await article.getAttribute('data-status'), expectedStatus);
        for (const [metric, value] of [['planned', 10], ['counted', 10], ['receipt-count', 2], ['replayed-receipts', 1]]) {
          assert.equal(await article.locator(`[data-count="${metric}"]`).getAttribute('data-value'), String(value));
        }
        assert.ok(await article.getByText(`Faltas: ${shortage} · Sobras: ${surplus}`, { exact: true }).isVisible());
      }
      assert.ok(await page.getByText('não liberou pedidos nem confirmou saída física').isVisible());
      await page.getByRole('link', { name: 'Comparar os resultados' }).click();
      assert.match(page.url(), /#conferencia$/);
      assert.equal(await page.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth), true);
    } finally {
      await context.close();
    }
  }
  assert.deepEqual(external, []);
});
