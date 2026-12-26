import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const dist = resolve(fileURLToPath(new URL('../dist/', import.meta.url)));
const origin = 'http://127.0.0.1';
const route = '/n1/demos/';
const choices = [
  ['Conferir estoque', '/n1/visao/?treino=endereco'],
  ['Ver evidência e lacuna', '/n1/confiabilidade/'],
  ['Comparar consumo', '/n1/recursos/'],
];
const target = (path) => {
  const { pathname } = new URL(path, origin);
  return resolve(dist, '.' + pathname + (pathname.endsWith('/') ? 'index.html' : ''));
};

test('a entrada publicada no build aponta para três rotas distintas e mostra os limites', async () => {
  // A execução deste trecho espera o resultado da promessa antes de atribuir um valor a text.
  const text = await readFile(target(route), 'utf8');
  assert.match(text, /<h1[^>]*>Escolha uma demonstração<\/h1>/);
  assert.match(text, /dados sintéticos e não controlam equipamentos nem alteram estoque real/);
  for (const [, href] of [...choices, ['', '/n1/bancada/'], ['', '/n1/']]) {
    assert.ok(text.includes('href="' + href + '"'));
    assert.ok((await stat(target(href))).size > 0, href);
  }
});

test('Chromium abre três escolhas com teclado e sem JS a 320/360 px', { timeout: 20_000 }, async (t) => {
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
  t.after(() => browser.close());
  const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript', '.woff2': 'font/woff2', '.json': 'application/json', '.svg': 'image/svg+xml' };
  for (const width of [320, 360]) {
    const context = await browser.newContext({ viewport: { width, height: 800 }, javaScriptEnabled: false, serviceWorkers: 'block' });
    try {
      let atIndex = false;
      // external começa sem itens. Procure um push para descobrir como a lista cresce.
      const external = [];
      await context.route('**/*', async (request) => {
        const url = new URL(request.request().url());
        if (url.origin !== origin) {
          if (atIndex) external.push(url.origin);
          return request.abort();
        }
        const file = target(url.href);
        if (!file.startsWith(dist + sep)) return request.abort();
        try {
          await request.fulfill({ body: await readFile(file), contentType: types[extname(file)] });
        } catch (error) {
          if (error.code !== 'ENOENT') throw error;
          await request.fulfill({ status: 404, body: '' });
        }
      });
      const page = await context.newPage();
      page.setDefaultTimeout(3000);
      page.setDefaultNavigationTimeout(5000);
      for (const [i, [name, href]] of choices.entries()) {
        atIndex = true;
        assert.equal((await page.goto(origin + route)).status(), 200);
        const nav = page.getByRole('navigation', { name: 'Por onde começar' });
        assert.equal(await nav.getByRole('link').count(), 3);
        assert.equal(await page.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth), true, 'overflow em ' + width);
        await nav.getByRole('link', { name: choices[0][0] }).focus();
        for (let tab = 0; tab < i; tab++) await page.keyboard.press('Tab');
        const link = nav.getByRole('link', { name });
        assert.equal(await link.evaluate((element) => element === document.activeElement), true);
        atIndex = false;
        const navigation = page.waitForNavigation();
        await page.keyboard.press('Enter');
        assert.equal((await navigation).status(), 200);
        assert.equal(page.url(), origin + href);
      }
      assert.deepEqual(external, []);
    } finally {
      await context.close();
    }
  }
});
