import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch(process.env.CHROMIUM_PATH
  ? {executablePath:process.env.CHROMIUM_PATH} : {channel:'chrome'});
const base='http://127.0.0.1:8766';
try {
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce',
    permissions:['clipboard-read','clipboard-write']});
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== base || url.pathname === '/favicon.ico') return route.fulfill({status:204});
    return route.continue();
  });
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});
  await page.goto(base+'/en/lab/');
  await page.locator('svg [data-state=active]').waitFor();
  assert.equal(await page.locator('svg [data-state=active] text').textContent(),'Gemini');
  await page.getByRole('button',{name:'Inject HTTP 429'}).click();
  assert.equal(await page.locator('svg [data-state=active] text').textContent(),'NVIDIA NIM');
  assert.match(await page.locator('[data-trace]').innerText(),/"event":"circuit.open".*"status":429/);
  await page.getByRole('button',{name:'Kill Primary Provider'}).click();
  assert.match(await page.locator('[data-trace]').innerText(),/"status":503/);
  const plots=page.locator('[data-dyno-plots]');
  await plots.scrollIntoViewIfNeeded();
  await plots.locator('.uplot').first().waitFor();
  await page.waitForFunction(()=>document.querySelector('[data-dyno-plots]').dataset.ready==='true');
  assert.equal(await plots.locator('canvas').count(),4);
  await page.waitForFunction(()=>document.querySelector('[data-reading]').value!=='—');
  assert.equal(await page.locator('[data-play]').textContent(),'Play');
  assert.ok(await plots.locator('canvas').first().evaluate(el=>el.width>0 && el.height>0 && el.getContext('2d').getImageData(0,0,el.width,el.height).data.some(v=>v!==0)));
  const slider=page.locator('#pull-rpm');
  const box=await slider.boundingBox();
  await slider.click({position:{x:Math.round(box.width * (4880-2000)/(7200-2000)),y:box.height/2}});
  const scrubbed=Number(await slider.inputValue());
  assert.ok(scrubbed>4780 && scrubbed<4980);
  await slider.press('ArrowRight');
  const baseTorque=await page.locator('[data-reading]').first().textContent();
  assert.match(await page.locator('[data-event]').textContent(),/Knock correction · −[34]/);
  await page.getByRole('button',{name:'Calibrated Map'}).click();
  assert.notEqual(await page.locator('[data-reading]').first().textContent(),baseTorque);
  await page.getByRole('button',{name:'Play',exact:true}).click();
  await page.waitForFunction(()=>Number(document.querySelector('[data-rpm]').value)>4900);
  await page.getByRole('button',{name:'Pause',exact:true}).click();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  for(const [path,locale] of [['/pt/','pt'],['/observatorio/','pt'],['/en/lab/','en']]) {
    await page.goto(base+path);
    await page.keyboard.press('Control+k');
    const input=page.getByRole('dialog').getByRole('combobox');
    const command=locale==='pt'?'Alternar grade de telemetria':'Toggle telemetry grid';
    await input.fill(command);
    assert.ok((await page.getByRole('dialog').getByRole('listbox').getByRole('option').first().innerText()).startsWith(command));
    await input.press('Enter');
    assert.notEqual(await page.evaluate(()=>localStorage.getItem('vertice.telemetry-grid')),null);
    await input.press('Escape');await page.getByRole('dialog').waitFor({state:'hidden'});
  }
  await page.keyboard.press('Control+k');
  const input=page.getByRole('dialog').getByRole('combobox');await input.fill('WhatsApp');await input.press('Enter');
  await page.waitForFunction(async()=>await navigator.clipboard.readText()==='+5541997857043');
  await input.fill('Linux');await input.press('Enter');await page.waitForURL('**/en/linux-security/');
  assert.ok(await page.evaluate(()=>document.documentElement.classList.contains('vl-scan')));
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto(base+'/en/lab/');
  await page.waitForFunction(()=>Number(document.querySelector('[data-packet]').getAttribute('cx'))>65);
  await page.getByRole('button',{name:'Inject HTTP 429'}).click();
  await page.waitForFunction(()=>document.querySelector('svg [data-state=active] text')?.textContent==='Gemini', { }, {timeout:12000});
  assert.match(await page.locator('[data-trace]').textContent(),/"event":"circuit.closed"/);
  assert.deepEqual(errors,[]);
  console.log('Chromium verified failover, ECU replay, reduced motion, mobile width, PT/EN/legacy HUD, clipboard, grid persistence and keyboard navigation.');
} finally { await browser.close(); }
