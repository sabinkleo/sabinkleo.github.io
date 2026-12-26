import {test,expect} from '@playwright/test';
const base='http://127.0.0.1:8766';
test.use({channel:process.env.CHROMIUM_PATH?undefined:'chrome',launchOptions:{executablePath:process.env.CHROMIUM_PATH},reducedMotion:'reduce'});
for(const status of [503]){
  test.describe('local mode',()=>{
    let calls;
    test.beforeEach(async({page})=>{
      calls=[];
      await page.route('**/api/ai',route=>{
        calls.push(route.request().url());return route.fulfill({status,json:{error:'Retired endpoint'}});
      });
    });
    test('hero and command palette preview before routing',async({page})=>{
      await page.goto(base+'/en/');const hero=page.locator('[data-ai-entry=intent]');
      await hero.getByRole('textbox').fill('FT550 turbo private-example');await hero.getByRole('button',{name:'Preview route'}).click();
      await expect(hero.locator('a')).toHaveAttribute('href',/auto-telemetry.*FT550/);
      await page.keyboard.press('Control+k');const dialog=page.getByRole('dialog');
      await dialog.getByRole('textbox').fill('Linux SSH');await dialog.getByText('Preview route').click();
      await dialog.getByRole('link',{name:'Open linux-security'}).click();
      await expect(page.locator('[data-ai-entry=intake] textarea')).toHaveValue(/SSH/);
      expect(calls).toHaveLength(0);
    });
    for(const [track,input] of [['auto-telemetry','Civic 2011 turbo FT550'],['ai-ops','Gemini 429 retry']]){
      test('intake '+track,async({page})=>{
        await page.goto(base+'/en/'+track+'/');const box=page.locator('[data-ai-entry=intake]');await box.scrollIntoViewIfNeeded();
        await box.getByRole('textbox').fill(input);await box.getByText('Analyze setup').click();
        await expect(box).toHaveAttribute('data-source','local');
        await expect(box.locator('pre')).toContainText('21–30');await expect(box.locator('a')).toHaveAttribute('href',/wa.me.*text=/);
        expect(calls).toHaveLength(0);
      });
    }
    test('both telemetry events',async({page})=>{
      await page.goto(base+'/en/lab/');await page.locator('#narrate').check();await page.locator('[data-rate]').click();
      await expect(page.locator('#narration')).toContainText('quota');await page.locator('#pull-rpm').scrollIntoViewIfNeeded();
      await expect(page.locator('[data-reading]').first()).not.toHaveText('—');
      await page.locator('#pull-rpm').evaluate(el=>{el.value='4880';el.dispatchEvent(new Event('input',{bubbles:true}));});await expect(page.locator('#narration')).toContainText('knock');
      await page.locator('#lab-remix').click();expect(calls).toHaveLength(0);
      await expect(page.locator('#lab-angles')).toContainText('Contra-Intuitivo');
      await page.locator('#lab-mode').selectOption('Modo Caos Controlado');
      expect(calls).toHaveLength(0);
    });
    test('local teardown, opt-in audit and print safety',async({page})=>{
      await page.goto(base+'/en/teardown/?c=%3Cscript%3Eprivate-example');await page.locator('#sample').click();
      await expect(page.locator('#status')).toHaveText('Analysis complete.');expect(calls).toHaveLength(0);
      await page.locator('#deep-audit').click();await expect(page.locator('#audit-result')).toContainText('Contra-Intuitivo');
      expect(calls).toHaveLength(0);
      expect(JSON.stringify(calls)).not.toContain('private-example');
      await page.locator('#audit-remix').click();expect(calls).toHaveLength(0);await expect(page.locator('#audit-result img')).toHaveCount(0);expect(await page.evaluate(()=>window.xss)).toBeUndefined();
      await page.emulateMedia({media:'print'});await expect(page.locator('#audit-result')).toBeVisible();
    });
    test('operator queue, archive, deduplication and creative handoff',async({page})=>{
      const endpoint='https://mock.verticelabs.me/v1';
      await page.route('**/crm/config.json',r=>r.fulfill({json:{endpoint,project:'p',database:'d',table:'t'}}));
      await page.route(endpoint+'/**',r=>r.fulfill({headers:{'Access-Control-Allow-Origin':base,'Access-Control-Allow-Credentials':'true'},json:r.request().url().includes('/account')?{}:{rows:[{$id:'fixture',lead:JSON.stringify({name:'Fixture',segment:'mobile',whatsapp:'5541999990000',hypotheses:[{text:'Medir fila'},{text:'medir fila'}],reviewed_archive:[{text:'Anterior'}]}),state:'{}'}]}}));
      await page.goto(base+'/crm/');await page.getByRole('button',{name:'Fixture'}).click();
      await expect(page.locator('#hypotheses li')).toHaveCount(1);await expect(page.locator('#archive')).not.toHaveAttribute('open','');
      await page.locator('#generate-hook').click();await expect(page.locator('#ai-hypothesis')).toContainText('Cavalo de Troia');
      await expect(page.locator('#hook-wa')).toHaveAttribute('href',/wa.me.*text=/);expect(calls).toHaveLength(0);
      // A execução deste trecho espera o resultado da promessa antes de atribuir um valor a columns.
      const columns=await page.locator('.command-center').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);expect(columns).toBe(2);
    });
  });
}

test('article guide uses published excerpts without network AI requests',async({page})=>{
  const requests=[];
  await page.route('**/api/ai',route=>{requests.push(route.request().url());return route.abort();});
  await page.goto(base+'/observatorio/google-workspace-mcp-cli/');
  const panel=page.locator('.article-assistant');
  await expect(panel.getByRole('button')).toHaveCount(4);
  for (const mode of ['summary','actions']) {
    await panel.locator('[data-article-mode='+mode+']').click();
    await expect(panel.locator('.article-answer')).toHaveAttribute('data-source','editorial');
    await expect(panel.locator('.article-answer')).toContainText('Trecho editorial:');
  }
  expect(requests).toHaveLength(0);
  await expect(page.locator('#fontes')).toBeVisible();
});
