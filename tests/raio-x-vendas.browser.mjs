import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

test('public sales diagnostic works at mobile and desktop widths', async () => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const temp = await mkdtemp(join(tmpdir(), 'raio-x-browser-'));
  const release = join(temp, 'release');
  let server, browser;
  try {
    execFileSync(process.execPath, ['scripts/build-release.mjs', release], { cwd: root });
    const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2' };
    server = createServer(async (request, response) => {
      try {
        let path = new URL(request.url, 'http://localhost').pathname;
        if (path.endsWith('/')) path += 'index.html';
        const file = resolve(release, '.' + path);
        if (!file.startsWith(release + sep)) throw Error('Invalid path');
        response.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream');
        response.end(await readFile(file));
      } catch {
        response.statusCode = 404;
        response.end();
      }
    });
    await new Promise(done => server.listen(0, '127.0.0.1', done));
    const base = 'http://127.0.0.1:' + server.address().port;
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    const errors = [], external = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
      if (!route.request().url().startsWith(base + '/')) {
        external.push(route.request().url());
        return route.abort();
      }
      return route.continue();
    });
    await page.addInitScript(() => {
      window.open = url => { window.contactDraft = url; };
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: async text => { window.copiedDiagnostic = text; } }
      });
    });
    for (const width of [320, 360, 768, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(base + '/raio-x-vendas/');
      assert.match(await page.locator('#potential').innerText(), /2\.880/);
      await page.locator('#recovery').fill('50');
      assert.match(await page.locator('#potential').innerText(), /1\.440/);
      await page.locator('#ticket').fill('0.35');
      await page.locator('#margin').fill('38.72');
      assert.match(await page.locator('#breakeven').innerText(), /12\.500/);
      await page.locator('#ticket').fill('-1');
      assert.equal(await page.locator('#whats').isDisabled(), true);
      assert.equal(await page.locator('#validation').isVisible(), true);
      assert.equal(await page.locator('#potential').innerText(), '—');
      await page.locator('#ticket').fill('');
      assert.equal(await page.locator('#copy').isDisabled(), true);
      for (const [id, value] of Object.entries({
        leads: '1000000', missed: '100', recovery: '100', close: '100',
        ticket: '10000000', margin: '100', ads: '10000000'
      })) await page.locator('#' + id).fill(value);
      const dimensions = await page.evaluate(() => ({
        viewport: innerWidth, document: document.documentElement.scrollWidth
      }));
      assert.ok(dimensions.document <= width, JSON.stringify(dimensions));
      await page.locator('#source').selectOption('yes');
      await page.locator('#copy').click();
      const copied = await page.evaluate(() => window.copiedDiagnostic);
      assert.match(copied, /Origem registrada: sim/);
      await page.locator('#whats').click();
      const draft = await page.evaluate(() => window.contactDraft);
      assert.equal(new URL(draft).hostname, 'wa.me');
      assert.equal(new URL(draft).searchParams.get('text'), copied);
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
  } finally {
    if (browser) await browser.close();
    if (server) await new Promise(done => server.close(done));
    await rm(temp, { recursive: true, force: true });
  }
});
