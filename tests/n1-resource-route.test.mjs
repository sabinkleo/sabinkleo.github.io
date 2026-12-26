import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { compareResourceIntensity } from '../tools/senai/resource-intervals.mjs';

const dist = resolve(fileURLToPath(new URL('../dist/', import.meta.url)));
const file = resolve(dist, 'n1/recursos/index.html');
const at = minute => new Date(Date.UTC(2026, 0, 1, 12, minute)).toISOString();
const params = { scope: 'synthetic', unit: 'kWh', window: { start: at(0), end: at(40) }, maxGapMs: 600_000 };
const meter = (values, resetIndex = -1) => ({
  ...params, readings: values.map((value, i) => ({ at: at(i * 10), value, reset: i === resetIndex })),
});
const ref = meter([100, 103, 106, 109, 112]);
const complete = meter([40, 42, 45, 47, 50]);
const partial = meter([40, null, 45, 1, 4], 3);
const quantity = value => ({ scope: params.scope, unit: 'piece', window: params.window, quantity: value });
const expected = {
  complete: compareResourceIntensity(ref, complete, quantity(12), quantity(5)),
  partial: compareResourceIntensity(ref, partial, quantity(12), quantity(5)),
};
const missing = compareResourceIntensity(ref, complete, quantity(12), quantity(null));
const rateLabel = (value, signed = false) => value === null ? 'Sem evidência'
  : new Intl.NumberFormat('pt-BR', signed ? { signDisplay: 'exceptZero' } : {}).format(value) + ' kWh/peça';

test('HTML construído distingue consumo total, intensidade e ausência de base', async () => {
  const html = await readFile(file, 'utf8');
  assert.deepEqual([expected.complete.resourceComparison.baseline.observedDelta,
    expected.complete.resourceComparison.candidate.observedDelta,
    expected.complete.resourceComparison.observedDifference], [12, 10, -2]);
  assert.deepEqual([expected.complete.baselineIntensity, expected.complete.candidateIntensity,
    expected.complete.observedIntensityDifference], [1, 2, 1]);
  assert.equal(expected.partial.reason, 'unknown_coverage');
  assert.deepEqual([expected.partial.baselineIntensity, expected.partial.candidateIntensity,
    expected.partial.observedIntensityDifference], [null, null, null]);
  assert.equal(missing.reason, 'unknown_output');
  assert.equal(missing.observedIntensityDifference, null);
  for (const [id, result] of Object.entries(expected)) {
    const card = html.match(new RegExp('<article[^>]*data-case="' + id + '"[^>]*>[\\s\\S]*?<\\/article>'))?.[0];
    assert.ok(card, id);
    assert.match(card, new RegExp('data-intensity-comparison="' + (result.comparable ? 'comparable' : result.reason) + '"'));
    assert.match(card, /data-output="baseline"[^>]*data-value="12"[^>]*>12 peças/);
    assert.match(card, /data-output="candidate"[^>]*data-value="5"[^>]*>5 peças/);
    for (const [metric, value] of Object.entries({
      baseline: result.baselineIntensity, candidate: result.candidateIntensity, difference: result.observedIntensityDifference,
    })) {
      assert.match(card, new RegExp('data-intensity="' + metric + '"[^>]*data-value="' + (value ?? 'unknown') + '"'));
      assert.ok(card.includes(rateLabel(value, metric === 'difference')));
    }
  }
  assert.match(html, /data-output-case="missing"[^>]*data-intensity-reason="unknown_output"/);
  assert.match(html, /Sem produção registrada: sem taxa calculada/);
  assert.match(html, /Consumir menos no total não significa consumir menos por peça/);
});

test('HTML construído explicita unidade, janela e diferença só com cobertura igual', async () => {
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
      for (const [id, result] of Object.entries(expected)) {
        const card = page.locator(`article[data-case="${id}"]`);
        assert.ok(await card.getByRole('heading', { name: 'Consumo por peça' }).isVisible());
        const comparison = card.locator('[data-intensity-comparison]');
        assert.equal(await comparison.getAttribute('data-intensity-comparison'), result.comparable ? 'comparable' : result.reason);
        for (const [key, value, label] of [
          ['baseline', result.baselineQuantity, 'Produção hipotética de referência'],
          ['candidate', result.candidateQuantity, 'Produção hipotética do cenário'],
        ]) {
          assert.ok(await card.getByText(label, { exact: true }).isVisible());
          const cell = card.locator(`[data-output="${key}"]`);
          assert.equal(await cell.getAttribute('data-value'), String(value));
          assert.equal((await cell.textContent()).trim(), value + ' peças');
          assert.ok(await cell.isVisible());
        }
        for (const [metric, value, label] of [
          ['baseline', result.baselineIntensity, 'Referência por peça'],
          ['candidate', result.candidateIntensity, 'Cenário por peça'],
          ['difference', result.observedIntensityDifference, 'Diferença por peça'],
        ]) {
          assert.ok(await card.getByText(label, { exact: true }).isVisible());
          const cell = card.locator(`[data-intensity="${metric}"]`);
          assert.equal(await cell.getAttribute('data-value'), String(value ?? 'unknown'));
          assert.equal((await cell.textContent()).trim(), rateLabel(value, metric === 'difference'));
          assert.ok(await cell.isVisible());
        }
      }
      const absent = page.locator('[data-output-case="missing"]');
      assert.equal(await absent.getAttribute('data-intensity-reason'), missing.reason);
      assert.equal((await absent.textContent()).trim(), 'Sem produção registrada: sem taxa calculada.');
      assert.ok(await absent.isVisible());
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
