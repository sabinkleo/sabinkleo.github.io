import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const origin = process.env.SITE_TEST_ORIGIN || 'http://127.0.0.1:8765';
const out = 'docs/design';
await mkdir(out, { recursive: true });
// A execução deste trecho espera o resultado da promessa antes de atribuir um valor a browser.
const browser = await chromium.launch({ headless:true });

try {
  for (const [lang, route] of [['en','/'],['pt','/pt/']]) {
    for (const theme of ['light','lavender']) {
      for (const [width,height] of [[360,800],[1440,900]]) {
        const context = await browser.newContext({ viewport:{width,height}, colorScheme:'dark' });
        await context.addInitScript(({ theme }) => {
          localStorage.setItem('vl-theme', theme);
          localStorage.setItem('vertice_measurement_consent_v2', 'none');
        }, { theme });
        const page = await context.newPage();
        const response = await page.goto(origin + route, { waitUntil:'domcontentloaded' });
        assert.equal(response?.status(), 200, route);
        await page.locator('inspection-sheet').waitFor();
        await page.evaluate(() => document.fonts.ready);
        const state = await page.evaluate(() => ({
          width:document.documentElement.scrollWidth,
          ground:getComputedStyle(document.body).backgroundColor,
          theme:document.documentElement.dataset.theme,
          h1:document.querySelector('h1')?.textContent?.trim(),
        }));
        assert.ok(state.width <= width, `${route} overflows at ${width}px`);
        assert.equal(state.theme, theme, `${route} did not apply ${theme} theme`);
        assert.equal(state.ground, theme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(245, 238, 255)');
        assert.ok(state.h1, `Missing homepage headline for ${route}`);
        const filename = `${out}/home-${lang}-${theme}-${width}x${height}.png`;
        await page.screenshot({ path:filename, fullPage:false, animations:'disabled' });
        console.log(`Captured ${filename}`);
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
}
