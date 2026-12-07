import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const baseUrl = process.env.SITE_URL || 'http://127.0.0.1:8765';
const outputDir = new URL('../docs/design/', import.meta.url);
await mkdir(outputDir, { recursive: true });

const cases = [
  { direction: 'a', width: 360, height: 800 },
  { direction: 'a', width: 1440, height: 900 },
  { direction: 'b', width: 360, height: 800 },
  { direction: 'b', width: 1440, height: 900 },
];
const browser = await chromium.launch({ headless: true });
try {
  for (const { direction, width, height } of cases) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    const response = await page.goto(`${baseUrl}/.scratch/design-directions/index.html?d=${direction}`, { waitUntil: 'networkidle' });
    assert.equal(response?.status(), 200, `Direction ${direction} should load at ${width}px`);
    await page.evaluate(() => document.fonts.ready);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(overflow, false, `Direction ${direction} overflows at ${width}px`);
    await page.screenshot({ path: new URL(`direction-${direction}-${width}x${height}.png`, outputDir).pathname });
    await page.getByRole('button', { name: /Run stock check/ }).click();
    await page.getByRole('status').getByText('2 of 3 flagged.').waitFor();
    await page.close();
  }
  console.log('Direction study: A/B at 360×800 and 1440×900; state change and overflow checks passed.');
} finally {
  await browser.close();
}
