import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { chromium } from 'playwright';

const origin = process.env.SITE_TEST_ORIGIN || 'http://127.0.0.1:8765';

function builtHtmlRoutes(directory = 'dist') {
  // routes começa sem itens. Procure um push para descobrir como a lista cresce.
  const routes = [];
  for (const entry of readdirSync(directory, { withFileTypes:true })) {
    if (entry.name.startsWith('.')) continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) routes.push(...builtHtmlRoutes(path));
    else if (entry.isFile() && entry.name.endsWith('.html') && entry.name !== '404.html') {
      const relativePath = relative('dist', path).split(sep).join('/');
      routes.push(relativePath === 'index.html' ? '/' : relativePath.endsWith('/index.html')
        ? '/' + relativePath.slice(0, -'index.html'.length)
        : '/' + relativePath);
    }
  }
  return routes;
}

function isMetaRefreshRoute(route) {
  const file = route === '/' ? join('dist', 'index.html') : route.endsWith('/')
    ? join('dist', route.slice(1), 'index.html')
    : join('dist', route.slice(1));
  return /<meta\b[^>]*http-equiv=["']?refresh/i.test(readFileSync(file, 'utf8'));
}

const routes = builtHtmlRoutes();
assert.ok(routes.length > 40, `Expected the complete built site, found ${routes.length} routes`);
// A execução deste trecho espera o resultado da promessa antes de atribuir um valor a browser.
const browser = await chromium.launch({ headless:true });
const violations = [];
const documentOverflows = [];

try {
  for (const theme of ['light','lavender']) {
    const context = await browser.newContext({ viewport:{ width:360, height:800 }, colorScheme:'dark' });
    await context.addInitScript(value => {
      localStorage.setItem('vl-theme', value);
      localStorage.setItem('vertice_measurement_consent_v2', 'none');
    }, theme);
    const page = await context.newPage();

    try {
      // O for…of percorre os valores de routes. Em cada volta, route representa um deles.
      for (const route of routes) {
        const response = await page.goto(origin + route, { waitUntil:'domcontentloaded', timeout:45000 });
        assert.equal(response?.status(), 200, `${route} (${theme})`);
        if (isMetaRefreshRoute(route)) await page.waitForURL(url => url.pathname !== route, { timeout:10000 });
        await page.evaluate(() => document.fonts.ready);

        const result = await page.evaluate(() => {
        const selectorFor = element => {
          const segments = [];
          let node = element;
          while (node && node.nodeType === Node.ELEMENT_NODE) {
            let segment = node.tagName.toLowerCase();
            if (node.id) {
              segment += `#${CSS.escape(node.id)}`;
              segments.unshift(segment);
              break;
            }
            const className = typeof node.className === 'string' ? node.className : node.className?.baseVal || '';
            const classes = className.trim().split(/\s+/).filter(Boolean);
            if (classes.length) segment += classes.map(name => `.${CSS.escape(name)}`).join('');
            const siblings = node.parentElement
              ? [...node.parentElement.children].filter(sibling => sibling.tagName === node.tagName)
              : [];
            if (siblings.length > 1) segment += `:nth-of-type(${siblings.indexOf(node) + 1})`;
            segments.unshift(segment);
            node = node.parentElement;
          }
          return segments.join(' > ');
        };
        const elements = [...document.querySelectorAll('html, body, body *')];
        return {
          lang:document.documentElement.lang || 'unknown',
          scrollWidth:document.documentElement.scrollWidth,
          offenders:elements.map(element => {
            const rect = element.getBoundingClientRect();
            return { selector:selectorFor(element), right:rect.right, width:rect.width };
          }).filter(item => item.right > innerWidth),
        };
        });

        if (result.scrollWidth > 360) documentOverflows.push(`${route} [${result.lang}, ${theme}] document scrollWidth=${result.scrollWidth}px`);
        for (const item of result.offenders) {
          const line = `${route} [${result.lang}, ${theme}] ${item.selector} width=${item.width.toFixed(2)}px right=${item.right.toFixed(2)}px`;
          violations.push(line);
          console.log(line);
        }
      }
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}

console.log(`Overflow audit: ${routes.length} built routes × 2 themes at 360×800; ${violations.length} elements exceed the viewport right edge; ${documentOverflows.length} documents have scrollWidth over 360px.`);
for (const line of documentOverflows) console.log(line);
assert.equal(documentOverflows.length, 0, 'Every built route must fit a 360px viewport.');
