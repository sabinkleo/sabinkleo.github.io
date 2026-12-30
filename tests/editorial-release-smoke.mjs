import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, extname, resolve, sep } from 'node:path';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
const tmp = await mkdtemp(join(tmpdir(),'vertice-observatorio-'));
const root = join(tmp,'release');
execFileSync(process.execPath,['scripts/build-release.mjs',root]);
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.xml':'application/xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{
  try {
    const path=new URL(req.url,'http://localhost').pathname;
    let file=resolve(root,'.'+decodeURIComponent(path));
    if(file!==root&&!file.startsWith(root+sep))throw Error();
    if((await stat(file)).isDirectory())file=join(file,'index.html');
    res.setHeader('Content-Type',types[extname(file)]||'application/octet-stream');
    res.end(await readFile(file));
  }catch{res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
  browser=await chromium.launch({headless:true});
  for(const [width,height] of [[320,568],[360,800],[390,844],[768,1024],[1366,900]]){
    const page=await browser.newPage({viewport:{width,height}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
    let r=await page.goto(origin+'/');assert.equal(r.status(),200);
    const action=page.getByRole('link',{name:'Conversar grátis pelo WhatsApp',exact:false});
    const box=await action.boundingBox();assert.ok(box&&box.y+box.height<=height,'primary CTA below initial viewport '+width);
    assert.equal(await page.locator('#servicos .card').count(),3);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await page.screenshot({path:join(process.cwd(),'vitrine-'+width+'.png')});
    await page.locator('header').getByRole('link',{name:'Observatório'}).click();
    await page.waitForURL(origin+'/observatorio/');
    assert.equal(await page.locator('.card').count(),7);
    for(const route of ['/observatorio/','/observatorio/observatorio-dezembro-2026/','/observatorio/calendario-marketing-2027-q1/']){
      r=await page.goto(origin+route);assert.equal(r.status(),200);
      assert.equal(await page.locator('h1').count(),1);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'overflow: '+width+' '+route);
      assert.equal(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor),'rgb(255, 255, 255)');
    }
    await page.goto(origin+'/observatorio/');
    await page.locator('input[name=busca]').fill('prazos para revisar');
    assert.equal(await page.locator('.card:visible').count(),1);
    await page.locator('.card:visible .read').click();
    await page.waitForURL(origin+'/observatorio/calendario-marketing-2027-q1/');
    assert.equal(await page.locator('#fontes li').count(),7);
    assert.ok(await page.getByText('31/12/2026',{exact:false}).isVisible());
    await page.goto(origin+'/observatorio/');
    await page.locator('input[name=busca]').fill('retrospectiva');
    assert.equal(await page.locator('.card:visible').count(),1);
    await page.locator('.card:visible button').click();
    assert.equal(await page.locator('.card:visible button').getAttribute('aria-pressed'),'true');
    await page.locator('.card:visible .read').click();
    await page.waitForURL(origin+'/observatorio/observatorio-dezembro-2026/');
    assert.equal(await page.locator('#fontes li').count(),7);
    assert.equal(errors.length,0,errors.join('\n'));
    await page.screenshot({path:join(process.cwd(),'observatorio-'+width+'.png')});
    console.log('PASS',width,'px storefront → search → favorite → edition (7 sources)');
    await page.goto(origin+'/');
    await page.locator('header').getByRole('link',{name:'Academy'}).click();
    await page.waitForURL(origin+'/academy/');
    assert.equal(await page.locator('.guide-card').count(),6);
    const guideLinks=await page.locator('.guide-card a').evaluateAll(els=>els.map(a=>a.href));
    for(const link of guideLinks) {
      r=await page.goto(link);assert.equal(r.status(),200);
      assert.equal(await page.locator('h1').count(),1);
      assert.ok(await page.getByRole('heading',{name:'Fontes oficiais'}).isVisible());
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'guide overflow '+width);
    }
    await page.goto(origin+'/solucoes/');
    const pictures=page.locator('#servicos figure.service-visual img');
    assert.equal(await pictures.count(),3);
    assert.equal(await page.getByText('Ilustração gerada por IA',{exact:true}).count(),3);
    await pictures.evaluateAll(async images=>{for(const img of images){if(img.loading!=='lazy'||!img.alt||img.getAttribute('width')!=='1152'||img.getAttribute('height')!=='864')throw Error('Invalid image semantics');img.loading='eager';await img.decode();if(img.naturalWidth!==1152||img.naturalHeight!==864)throw Error('Invalid source image');}});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'services overflow '+width);
    await pictures.first().scrollIntoViewIfNeeded();
    await page.screenshot({path:join(process.cwd(),'vitrine-services-'+width+'.png')});
    await page.goto(origin+'/academy/');
    const learning=page.locator('.learning-visual img');
    assert.equal(await learning.count(),1);
    assert.equal(await page.getByText('Ilustração gerada por IA',{exact:true}).count(),1);
    await learning.evaluate(async img=>{if(img.loading!=='lazy'||!img.alt)throw Error('Invalid learning image semantics');img.loading='eager';await img.decode();if(img.naturalWidth!==1152||img.naturalHeight!==864)throw Error('Invalid learning image dimensions');});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'academy overflow '+width);
    await page.screenshot({path:join(process.cwd(),'academy-'+width+'.png')});
    await learning.scrollIntoViewIfNeeded();
    await page.screenshot({path:join(process.cwd(),'academy-learning-'+width+'.png')});
    await page.getByText('Abrir ferramentas',{exact:false}).click();
    await page.waitForURL(origin+'/academy/ferramentas/');
    assert.equal(await page.locator('#check-fields select').count(),6);
    await page.locator('#answer-0').selectOption('yes');
    await page.locator('#answer-1').selectOption('no');
    await page.locator('#answer-2').selectOption('na');
    await page.getByRole('button',{name:'Ver próximos passos'}).click();
    assert.match(await page.locator('#check-result').innerText(),/1 de 5/);
    assert.match(await page.locator('#check-result').innerText(),/Falta verificar/);
    await page.getByRole('button',{name:'Exemplo fictício'}).click();
    const cost=await page.locator('#cost-result').innerText();
    assert.match(cost,/R\$\s*25,00/);assert.match(cost,/R\$\s*50,00/);assert.match(cost,/R\$\s*150,00/);assert.match(cost,/3×/);
    await page.locator('#contacts').fill('1');
    await page.getByRole('button',{name:'Calcular'}).click();
    assert.match(await page.locator('#cost-result').innerText(),/mesma coorte/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'tools overflow '+width);
    assert.equal(errors.length,0,errors.join('\n'));
    console.log('PASS',width,'px homepage → Academy → six guide pages → working checklist/calculator');
    await page.close();
  }
}finally{
  if(browser)await browser.close();
  await new Promise(resolve=>server.close(resolve));
  await rm(tmp,{recursive:true,force:true});
}
