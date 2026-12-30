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
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.xml':'application/xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'};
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
  for(const width of [320,360,1440]){
    const page=await browser.newPage({viewport:{width,height:900}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
    let r=await page.goto(origin+'/');assert.equal(r.status(),200);
    await page.getByText('Ler o Observatório de negócios').click();
    await page.waitForURL(origin+'/observatorio/');
    assert.equal(await page.locator('.card').count(),6);
    for(const route of ['/observatorio/','/observatorio/observatorio-dezembro-2026/']){
      r=await page.goto(origin+route);assert.equal(r.status(),200);
      assert.equal(await page.locator('h1').count(),1);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'overflow: '+width+' '+route);
      assert.equal(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor),'rgb(255, 255, 255)');
    }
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
    await page.close();
  }
}finally{
  if(browser)await browser.close();
  await new Promise(resolve=>server.close(resolve));
  await rm(tmp,{recursive:true,force:true});
}
