import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { verifyDiscovery } from './discovery.mjs';

// A execução deste trecho espera o resultado da promessa antes de atribuir um valor a browser.
const browser = await chromium.launch();
try {
  await verifyDiscovery(browser);
  for (const width of [320,375,390,768,1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    for (const t of [
      { path:'/', language:'en', title:'Draw a part in your browser.', inventory:'2 of 3 flagged', queue:'3 items queued', catalog:'2 of 3 SKUs flagged', repaired:'0 of 3 flagged', modes:['Inventory','Maintenance','Catalog audit'], window:'30 days' },
      { path:'/pt/', language:'pt-BR', title:'Desenhe uma peça no navegador.', inventory:'2 de 3 com divergências', queue:'3 itens na fila', catalog:'2 de 3 SKUs com falhas', repaired:'0 de 3 com falhas', modes:['Estoque','Manutenção','Auditoria de catálogo'], window:'Próximos 30 dias' },
    ]) {
      const response = await page.goto('http://127.0.0.1:4321' + t.path);
      assert.equal(response.status(), 200);
      assert.equal(await page.locator('html').getAttribute('lang'), t.language);
      assert.equal((await page.getByRole('heading', { level:1 }).innerText()).replace(/\s+/g, ' '), t.title);
      assert.equal(await page.locator('.method-section').count(), 1);
      assert.equal(await page.locator('.workshop-row').count(), 5);
      for (const href of ['/raio-x-vendas/','/solucoes/','/pt/catalogo/',t.path+'tools/cad/','/en/','/estudos/mecatronica/','/en/lab/','/games/']) {
        assert.equal(await page.locator(`.vl-home a[href="${href}"]`).count(), 1, `${t.path} ${href}`);
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px ${t.path} overflow`);

      const sheet = page.locator('inspection-sheet');
      await sheet.locator('[data-run]').click();
      assert.ok((await sheet.locator('[data-status]').innerText()).includes(t.inventory));
      assert.equal(await sheet.locator('[data-callout][data-state="flagged"]').count(), 2);

      await sheet.locator('[data-mode="maintenance"]').click();
      await sheet.locator('[data-window]').selectOption('30');
      await sheet.locator('[data-run]').click();
      assert.ok((await sheet.locator('[data-status]').innerText()).includes(t.queue));
      assert.equal(await sheet.locator('[data-callout][data-state="queued"]').count(), 3);
      assert.equal(await sheet.locator('[data-callout][data-state="flagged"]').count(), 0);
      assert.equal(await sheet.locator('[data-result="queued"]').count(), 3);
      assert.equal(await sheet.locator('[data-tick].is-filled').count(), 3);

      await sheet.locator('[data-mode="catalog"]').click();
      await sheet.locator('[data-run]').click();
      assert.ok((await sheet.locator('[data-status]').innerText()).includes(t.catalog));
      assert.equal(await sheet.locator('[data-callout][data-state="flagged"]').count(), 2);
      await sheet.locator('[data-repair]').click();
      assert.ok((await sheet.locator('[data-status]').innerText()).includes(t.repaired));
      assert.equal(await sheet.locator('[data-callout][data-state="clean"]').count(), 3);

      await page.keyboard.press('Control+k');
      const palette = page.locator('dialog.vl-command');
      await palette.waitFor();
      const search = palette.locator('input[type=search]');
      await search.fill(t.language === 'en' ? 'observatry' : 'observatrio');
      await palette.locator('button.vl-action').filter({ hasText:/Observat[oó]r/i }).first().waitFor({ timeout:10000 });
      await page.keyboard.press('Escape');
      assert.equal(await palette.isVisible(), false);
    }
    await page.close();
  }
  console.log('Bilingual inspection, navigation and keyboard flows passed across 5 viewport widths');
} finally {
  await browser.close();
}
