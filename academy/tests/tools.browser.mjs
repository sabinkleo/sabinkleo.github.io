import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve, join, extname, sep } from 'node:path';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('@playwright/test')); }
catch { ({ chromium } = require('playwright')); }
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.mjs': 'text/javascript',
  '.woff2': 'font/woff2', '.webp': 'image/webp' };
const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    let path = resolve(root, '.' + pathname);
    if (path !== root && !path.startsWith(root + sep)) throw Error('Invalid path');
    if ((await stat(path)).isDirectory()) path = join(path, 'index.html');
    response.setHeader('Content-Type', types[extname(path)] || 'application/octet-stream');
    response.end(await readFile(path));
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = 'http://127.0.0.1:' + server.address().port + '/academy/ferramentas/';
let browser;
try {
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
  for (const width of [320, 768, 1366]) {
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    const errors = [];
    const requests = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => { if (response.status() >= 400) errors.push(response.status() + ' ' + response.url()); });
    page.on('request', request => requests.push(request.url()));
    assert.equal((await page.goto(url)).status(), 200);
    await page.getByRole('button', { name: 'Calcular' }).waitFor({ state: 'visible' });
    assert.equal(await page.getByRole('button', { name: 'Calcular' }).isEnabled(), true);
    assert.equal(await page.locator('#check-fields select').count(), 6);
    const requestCount = requests.length;
    await page.locator('#answer-0').selectOption('yes');
    await page.locator('#answer-1').selectOption('no');
    await page.locator('#answer-2').selectOption('na');
    await page.getByRole('button', { name: 'Ver próximos passos' }).click();
    const checkResult = page.locator('#check-result');
    assert.match(await checkResult.innerText(), /1 de 5/);
    assert.match(await checkResult.innerText(), /Página explica região/);
    await page.locator('#answer-1').selectOption('yes');
    assert.match(await checkResult.innerText(), /Respostas alteradas/);
    for (const select of await page.locator('#check-fields select').all()) await select.selectOption('na');
    await page.getByRole('button', { name: 'Ver próximos passos' }).click();
    assert.match(await checkResult.innerText(), /Nenhuma verificação aplicável/);
    await page.locator('#check-form').getByRole('button', { name: 'Limpar' }).click();
    assert.equal(await page.locator('#answer-0').inputValue(), 'unknown');

    const costResult = page.locator('#cost-result');
    await page.getByRole('button', { name: 'Exemplo fictício' }).click();
    assert.match(await costResult.innerText(), /R\$\s*25,00/);
    assert.match(await costResult.innerText(), /3×/);
    await page.locator('#contacts').fill('1');
    assert.match(await costResult.innerText(), /Dados alterados/);
    await page.getByRole('button', { name: 'Calcular' }).click();
    assert.match(await costResult.innerText(), /mesma coorte/);
    assert.equal(await page.locator('#contacts').getAttribute('aria-invalid'), 'true');
    assert.equal(await page.locator('#qualified').getAttribute('aria-invalid'), 'true');
    assert.equal(await page.locator('#contacts').evaluate(input => input === document.activeElement), true);
    assert.equal(await page.locator('#contacts-error').isVisible(), true);

    await page.locator('#contacts').fill('12');
    await page.locator('#spend').fill('0.001');
    await page.getByRole('button', { name: 'Calcular' }).click();
    assert.match(await costResult.innerText(), /duas casas decimais/);
    assert.equal(await page.locator('#spend').getAttribute('aria-invalid'), 'true');
    await page.locator('#spend').fill('-1');
    await page.getByRole('button', { name: 'Calcular' }).click();
    assert.match(await costResult.innerText(), /não negativo/);
    await page.locator('#spend').fill('300');
    await page.locator('#contacts').fill('12.5');
    await page.getByRole('button', { name: 'Calcular' }).click();
    assert.match(await costResult.innerText(), /número inteiro/);
    await page.locator('#contacts').fill('1e3');
    await page.getByRole('button', { name: 'Calcular' }).click();
    assert.match(await costResult.innerText(), /notação científica/);
    await page.locator('#cost-form').getByRole('button', { name: 'Limpar' }).click();
    assert.equal(await page.locator('#spend').getAttribute('aria-invalid'), null);
    assert.match(await costResult.innerText(), /Preencha/);
    await page.getByRole('button', { name: 'Calcular' }).click();
    assert.match(await costResult.innerText(), /dado não preenchido/);
    await page.locator('#spend').fill('0');
    await page.locator('#contacts').fill('5');
    await page.locator('#qualified').fill('0');
    await page.locator('#customers').fill('0');
    await page.locator('#revenue').fill('0');
    await page.locator('#revenue').press('Enter');
    assert.match(await costResult.innerText(), /gasto zero/);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'overflow at ' + width);
    assert.equal(page.url(), url);
    assert.deepEqual(errors, []);
    assert.equal(requests.length, requestCount, 'form actions must not make network requests');
    await page.close();
    console.log('PASS', width + 'px checklist, validation, reset, keyboard and no transmission');
  }

  const noJs = await browser.newPage({ javaScriptEnabled: false });
  await noJs.goto(url);
  assert.equal(await noJs.getByRole('button', { name: 'Calcular' }).isEnabled(), false);
  assert.equal(await noJs.locator('#spend').isEnabled(), false);
  assert.equal(await noJs.locator('noscript p').isVisible(), true);
  assert.equal(noJs.url(), url);
  await noJs.close();
  console.log('PASS JavaScript disabled leaves forms unavailable');
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
