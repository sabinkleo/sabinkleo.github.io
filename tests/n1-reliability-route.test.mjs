import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { summarizeInspectionByCheck } from '../tools/senai/inspection-evidence.mjs';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const route = resolve(dist, 'n1/confiabilidade/index.html');
const plan = [{ itemId: 'SYN-1', requiredChecks: ['dimensao', 'etiqueta'] }];
const pass = { itemId: 'SYN-1', checkId: 'dimensao', eventId: 'E1', result: 'PASS', evidenceRef: 'P1' };
const fail = { itemId: 'SYN-1', checkId: 'etiqueta', eventId: 'E2', result: 'FAIL', evidenceRef: 'P2' };
const expectedCases = {
  complete: summarizeInspectionByCheck(plan, [pass, fail]).byCheck,
  partial: summarizeInspectionByCheck(plan, [pass]).byCheck,
};
const rateLabel = (rate) => rate === null ? 'Sem base para taxa' : new Intl.NumberFormat('pt-BR', { style: 'percent' }).format(rate);

test('HTML construído mostra triagem por tipo, denominador e taxa desconhecida distintos', async () => {
  // A execução deste trecho espera o resultado da promessa antes de atribuir um valor a html.
  const html = await readFile(route, 'utf8');
  assert.deepEqual(expectedCases.complete.map(x => [x.checkId, x.pass, x.fail, x.unknown, x.determinate, x.determinateFailureRate]),
    [['etiqueta', 0, 1, 0, 1, 1], ['dimensao', 1, 0, 0, 1, 0]]);
  assert.deepEqual(expectedCases.partial.map(x => [x.checkId, x.pass, x.fail, x.unknown, x.determinate, x.determinateFailureRate]),
    [['dimensao', 1, 0, 0, 1, 0], ['etiqueta', 0, 0, 1, 0, null]]);
  for (const [id, expected] of Object.entries(expectedCases)) {
    const card = html.match(new RegExp('<article[^>]*data-case="' + id + '"[^>]*>[\\s\\S]*?<\\/article>'))?.[0];
    assert.ok(card, id);
    const rows = [...card.matchAll(/<li[^>]*data-check="([^"]+)"[^>]*>[\s\S]*?<\/li>/g)];
    assert.deepEqual(rows.map(row => row[1]), expected.map(check => check.checkId));
    for (const [index, check] of expected.entries()) {
      const row = rows[index][0];
      for (const [name, value] of Object.entries({
        pass: check.pass, fail: check.fail, unknown: check.unknown, determinate: check.determinate,
        rate: check.determinateFailureRate ?? 'unknown',
        'no-observation': check.unknownReasons.NO_OBSERVATION,
        incomplete: check.unknownReasons.INCOMPLETE_EVIDENCE,
        conflicting: check.unknownReasons.CONFLICTING_OBSERVATIONS,
      })) assert.match(row, new RegExp('data-' + name + '="' + value + '"'));
      assert.ok(row.includes(rateLabel(check.determinateFailureRate)));
      if (check.unknown > 0) {
        assert.match(row, /data-unknown-breakdown/);
        assert.ok(row.includes('Sem observação: ' + check.unknownReasons.NO_OBSERVATION));
      } else assert.doesNotMatch(row, /data-unknown-breakdown/);
    }
  }
  assert.match(html, /A taxa de falhas considera apenas verificações determinadas/);
  assert.match(html, /não mede a taxa de defeitos da produção/);
});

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
  // external começa sem itens. Procure um push para descobrir como a lista cresce.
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
      for (const [id, expected] of Object.entries(expectedCases)) {
        const card = page.locator(`article[data-case="${id}"]`);
        assert.ok(await card.getByRole('heading', { name: 'Verificações por tipo' }).isVisible());
        assert.deepEqual(await card.locator('[data-check]').evaluateAll(rows => rows.map(row => row.getAttribute('data-check'))),
          expected.map(check => check.checkId));
        // O for…of percorre os valores de expected. Em cada volta, check representa um deles.
        for (const check of expected) {
          const row = card.locator(`[data-check="${check.checkId}"]`);
          assert.ok(await row.getByText(check.checkId === 'dimensao' ? 'Dimensão' : 'Etiqueta', { exact: true }).isVisible());
          for (const [name, value] of Object.entries({
            pass: check.pass, fail: check.fail, unknown: check.unknown, determinate: check.determinate,
            rate: check.determinateFailureRate ?? 'unknown',
            'no-observation': check.unknownReasons.NO_OBSERVATION,
            incomplete: check.unknownReasons.INCOMPLETE_EVIDENCE,
            conflicting: check.unknownReasons.CONFLICTING_OBSERVATIONS,
          })) assert.equal(await row.getAttribute('data-' + name), String(value));
          assert.ok(await row.getByText(`Conferiram: ${check.pass} · Reprovaram: ${check.fail} · Sem evidência: ${check.unknown}`, { exact: true }).isVisible());
          assert.ok(await row.getByText(`Falhas entre verificações determinadas: ${check.fail} de ${check.determinate}`, { exact: true }).isVisible());
          assert.equal((await row.locator('[data-rate-label]').textContent()).trim(), rateLabel(check.determinateFailureRate));
          assert.ok(await row.locator('[data-rate-label]').isVisible());
          if (check.unknown > 0) {
            const reasons = row.locator('[data-unknown-breakdown]');
            assert.ok(await reasons.isVisible());
            assert.equal((await reasons.textContent()).trim(), `Sem observação: ${check.unknownReasons.NO_OBSERVATION} · Evidência incompleta: ${check.unknownReasons.INCOMPLETE_EVIDENCE} · Observações conflitantes: ${check.unknownReasons.CONFLICTING_OBSERVATIONS}`);
          } else assert.equal(await row.locator('[data-unknown-breakdown]').count(), 0);
        }
      }
      await page.getByRole('link', { name: 'Ver os dois cenários' }).click();
      assert.match(page.url(), /#cenarios$/);
      assert.equal(await page.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth), true, 'overflow em ' + width);
    } finally {
      await context.close();
    }
  }
  assert.deepEqual(external, []);
});
