import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const site = 'https://verticelabs.me';
const worker = 'https://vertice-technical-triage-pages.sabino-fabio.workers.dev';
// A execução deste trecho espera o resultado da promessa antes de atribuir um valor a browser.
const browser = await chromium.launch({channel: 'chrome'});
try {
  const page = await browser.newPage({viewport: {width: 360, height: 800}});
  for(const n of [113,128,691,737,879])for(const type of ['apps','casos']){
    const route='/studio/'+type+'/'+n+'/';
    const res=await page.goto(site+route,{waitUntil:'domcontentloaded'});
    console.log(route,res.status());assert.equal(res.status(),200,route);
    await page.locator(type==='apps'?'#summary':'h1').waitFor();
  }
  for(const n of ['047','056','057','078','020','024','044','045','070','072']){
    const route='/studio/apps/'+n+'/';
    const response=await page.goto(site+route,{waitUntil:'domcontentloaded'});
    assert.equal(response.status(),200,route);
    await page.locator(['020','024','044','045','070','072'].includes(n)?'a[href="/studio/oficina/diario/#custody"]':'a[href="/studio/oficina/diario/"]').first().waitFor();
    console.log(route,200);
  }
  for(const n of ["067","079","080","081","088","089","093","126","139","145"]){
    const route='/studio/apps/'+n+'/';
    const response=await page.goto(site+route,{waitUntil:'domcontentloaded'});
    assert.equal(response.status(),200,route);
    await page.locator('a[href="/studio/oficina/diario/#fifo"]').waitFor();
    console.log(route,200);
  }
  for(const n of ["030","085","087","117","120","154"]){
    const route='/studio/apps/'+n+'/';
    const response=await page.goto(site+route,{waitUntil:'domcontentloaded'});
    assert.equal(response.status(),200,route);
    await page.locator('a[href="/studio/oficina/diario/#transfer"]').waitFor();
    console.log(route,200);
  }
  // obsoleteRequests começa sem itens. Procure um push para descobrir como a lista cresce.
  const obsoleteRequests = [];
  page.on('request', req => { if(new URL(req.url()).pathname === '/api/ai') obsoleteRequests.push(req.url()); });
  for (const route of ['/', '/pt/', '/pt/catalogo/', '/en/', '/en/lab', '/en/teardown', '/crm/']) {
    let response;
    for(let attempt=0;attempt<3;attempt++){
      response=await page.goto(site+route,{waitUntil:'domcontentloaded'});
      if(![502,503,504].includes(response.status()))break;
      console.log(route,'transient',response.status());await new Promise(resolve=>setTimeout(resolve,1500));
    }
    console.log(route, response?.status());
    assert.equal(response?.status(), 200, route);
    assert.equal(new URL(page.url()).origin, site);
  }
  for (const [path,lang] of [['/','en'],['/pt/','pt-BR'],['/pt/catalogo/','pt-BR']]) {
    await page.goto(site + path, {waitUntil:'domcontentloaded'});
    assert.equal(await page.locator('html').getAttribute('lang'),lang);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),path+' overflow');
    if(path === '/' || path === '/pt/') {
      const sheet=page.locator('inspection-sheet');
      await sheet.waitFor();
      await sheet.getByRole('button',{name:path==='/'?'Run stock check':'Conferir estoque'}).click();
      assert.match(await sheet.getByRole('status').textContent(),path==='/'?/2 of 3 flagged/:/2 de 3 com divergências/);
      await sheet.getByRole('button',{name:path==='/'?'Maintenance':'Manutenção'}).click();
      await sheet.locator('[data-window]').selectOption('30');
      await sheet.getByRole('button',{name:path==='/'?'Queue the 30-day window':'Enfileirar janela de 30 dias'}).click();
      assert.match(await sheet.getByRole('status').textContent(),path==='/'?/3 items queued/:/3 itens na fila/);
      assert.equal(await sheet.locator('[data-tick].is-filled').count(),3);
      await sheet.getByRole('button',{name:path==='/'?'Catalog audit':'Auditoria de catálogo'}).click();
      await sheet.getByRole('button',{name:path==='/'?'Run catalog audit':'Auditar catálogo'}).click();
      assert.match(await sheet.getByRole('status').textContent(),path==='/'?/2 of 3 SKUs flagged/:/2 de 3 SKUs com falhas/);
      await sheet.getByRole('button',{name:path==='/'?'Apply sample correction':'Aplicar correção de exemplo'}).click();
      assert.match(await sheet.getByRole('status').textContent(),path==='/'?/0 of 3 flagged/:/0 de 3 com falhas/);
    } else {
      const query='Vendas';
      const button='Ver trilha';
      const entry=page.locator('[data-ai-entry=intent]');
      await entry.getByRole('textbox').fill(query);
      await entry.getByRole('button',{name:button}).click();
      await entry.locator('a[href="/raio-x-vendas/"]').waitFor();
      await entry.getByRole('textbox').fill('zzzz-no-match');
      await entry.getByRole('button',{name:button}).click();
      assert.equal(await entry.locator('a').isVisible(),false);
    }
  }
  for (const path of ['/en/observatory/','/observatorio/','/solucoes/','/en/','/games/','/crm/']) {
    const response=await page.request.get(site+path);
    assert.equal(response.status(),200,path+' critical link');
  }
  await page.goto(site + '/en/', {waitUntil: 'domcontentloaded'});
  const responses = await page.evaluate(async ({worker}) => {
    const results = [];
    for (const [path, data] of [['/api/triage', {vertical:'ai-ops', answers:[0,0,0,0]}]]) {
      try {
        const response = await fetch(worker + path, {method:'POST', credentials:'omit',
          headers:{'Content-Type':'application/json'}, body:JSON.stringify(data), signal:AbortSignal.timeout(15000)});
        const body = await response.json().catch(() => null);
        results.push({path, status:response.status, body});
      } catch {
        results.push({path, status:0, body:null});
      }
    }
    return results;
  }, {worker});
  // O for…of percorre os valores de responses. Em cada volta, result representa um deles.
  for (const result of responses) console.log(result.path, result.status || 'browser fetch failed', result.body?.source || '');
  assert.equal(responses[0].status, 200);
  assert.equal(responses[0].body.score, 0);
  const hero = page.locator('[data-ai-entry=intent]');
  await hero.getByRole('textbox').fill('Gemini 429');
  await hero.getByRole('button', {name:'Preview route'}).click();
  await hero.locator('a[href*="/en/ai-ops/"]').waitFor();
  await page.keyboard.press('Control+k');
  await page.getByRole('dialog').waitFor();
  assert.deepEqual(obsoleteRequests, [], 'Retired endpoint must not be requested');
  for(const route of ['/studio/','/studio/oficina/','/studio/oficina/diario/']){
    const response=await page.goto(site+route,{waitUntil:'domcontentloaded'});
    assert.equal(response.status(),200,route);
    console.log('Studio production',route,response.status());
    if(route.endsWith('/diario/'))await page.locator('#inventory').waitFor();
    if(route.endsWith('/diario/'))await page.locator('#summary').filter({hasText:'Saldo'}).waitFor();
    if(route.endsWith('/oficina/'))assert.ok(await page.locator('#picker option').count()>=13);
  }
} finally {
  await browser.close();
}
