// Run from workspace-mobile against the production build on loopback.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { expect } from '@playwright/test';
import { plateParts } from '../src/draft/plate.mjs';

const site = 'https://verticelabs.me';
const origin = 'http://127.0.0.1:4321';
const publicPath = url => {
  const u = new URL(url);
  assert.equal(u.origin, site);
  assert.equal(url, site + u.pathname);
  return u.pathname;
};

async function inspectBuild(browser) {
  const page = await browser.newPage();
  const get = async path => {
    const response = await page.request.get(origin + path, { maxRedirects:0 });
    assert.equal(response.status(), 200, path);
    return response;
  };
  const robots = await (await get('/robots.txt')).text();
  // Leia a transformação de um único item dentro de map. O conjunto dos resultados forma maps.
  const maps = [...robots.matchAll(/^Sitemap: (\S+)/gm)].map(m => publicPath(m[1]));
  assert.deepEqual(maps.sort(), ['/en/observatory/sitemap.xml','/observatorio/sitemap.xml','/sitemap.xml']);
  const routes = new Map(), images = new Set();
  for (const map of maps) {
    const xml = await (await get(map)).text();
    const urls = await page.evaluate(body => {
      const doc = new DOMParser().parseFromString(body,'application/xml');
      return Array.from(doc.querySelectorAll('urlset > url > loc'), n => n.textContent);
    }, xml);
    assert.ok(urls.length, map);
    for (const url of urls) {
      const path = publicPath(url);
      assert.ok(!routes.has(path), 'Duplicate '+path);
      assert.doesNotMatch(path, /^\/(?:crm|control|en\/teardown|en\/catalog|signal-lab|analise-cripto|tunning|tools\/cad\/plate|(?:pt\/)?games\/rug-pull|preview)\//);
      // Parse the response as inert markup. Client scripts cannot repair missing metadata.
      const doc = await page.evaluate(html => {
        const d = new DOMParser().parseFromString(html,'text/html');
        const all = selector => [...d.querySelectorAll(selector)];
        return {
          title:d.title, lang:d.documentElement.lang, headings:all('h1').map(n => n.textContent.trim()),
          canonical:all('link[rel=canonical]').map(n => n.getAttribute('href')),
          alternate:Object.fromEntries(all('link[hreflang]').map(n => [n.hreflang,n.getAttribute('href')])),
          robots:all('meta[name=robots]').map(n => n.content).join(','),
          meta:Object.fromEntries(all('meta').map(n => [n.name || n.getAttribute('property'),n.content])),
          schema:all('script[type="application/ld+json"]').map(n => JSON.parse(n.textContent)),
          refresh:!!d.querySelector('meta[http-equiv=refresh i]')
        };
      }, await (await get(path)).text());
      assert.deepEqual(doc.canonical,[url],path);
      assert.ok(!doc.refresh && !/noindex/i.test(doc.robots),path);
      assert.equal(doc.headings.length,1,path);
      assert.ok(doc.title && doc.headings[0] && ['en','pt-BR'].includes(doc.lang),path);
      for (const key of ['description','og:title','og:description','og:type']) assert.ok(doc.meta[key], path+key);
      assert.equal(doc.meta['og:url'],url,path);
      images.add(publicPath(doc.meta['og:image']));
      for (const data of doc.schema) {
        assert.equal(data['@context'],'https://schema.org');
        assert.ok(data['@type'] && (data.name || data.headline),path);
        assert.equal(data.url,url,path);
        assert.equal(data.inLanguage,doc.lang,path);
        if (/Article$/.test(data['@type'])) assert.ok(data.author.name && Date.parse(data.datePublished),path);
      }
      routes.set(path,doc);
    }
  }
  // A execução deste trecho espera o resultado da promessa antes de atribuir um valor a directory.
  const directory = await (await get('/assets/public-routes.json')).json();
  assert.equal(directory.length,routes.size);
  for (const {path,title} of directory) assert.equal(routes.get(path)?.title,title,path);
  for (const image of images) assert.match((await get(image)).headers()['content-type'],/^image\//);
  for (const [path,doc] of routes) {
    for (const [locale,href] of Object.entries(doc.alternate)) {
      const other = routes.get(publicPath(href));
      assert.equal(other?.lang,locale === 'x-default' ? 'en' : locale,path);
      assert.equal(other.alternate[doc.lang],site+path,path);
      assert.equal(doc.alternate[doc.lang],site+path,path);
    }
  }
  for (const path of ['/','/pt/','/en/','/pt/catalogo/','/games/','/solucoes/','/raio-x-vendas/','/observatorio/','/en/observatory/','/tools/cad/','/pt/tools/cad/','/tools/cad/guide/','/pt/tools/cad/guide/']) {
    assert.ok(routes.has(path),path);
    assert.ok(routes.get(path).meta['og:image'],path);
  }
  for (const base of ['/','/tools/cad/','/tools/cad/guide/']) {
    const en = routes.get(base), pt = routes.get('/pt'+base);
    assert.notEqual(en.title,pt.title);
    assert.notEqual(en.meta.description,pt.meta.description);
    assert.equal(pt.alternate.en,site+base);
    assert.equal(en.alternate['pt-BR'],site+'/pt'+base);
    assert.ok(en.schema.length && pt.schema.length);
  }
  for (const path of ['/en/','/raio-x-vendas/','/pt/catalogo/']) assert.deepEqual(routes.get(path).alternate,{});
  console.log(maps.length+' sitemaps, '+routes.size+' unique canonical 200s and '+images.size+' social images');
  await page.close();
}

async function journey(browser, home, width, lavender) {
  const phone = width === 360;
  const viewport = { width, height:phone ? 800 : 900 };
  const page = await browser.newPage({viewport,hasTouch:phone,isMobile:phone,
    reducedMotion:'reduce',colorScheme:lavender ? 'dark' : 'light'});
  // errors começa sem itens. Procure um push para descobrir como a lista cresce.
  const errors = [];
  page.on('pageerror',e => errors.push(e.message));
  await page.route('**/*', route => route.request().url().startsWith(origin+'/') ? route.continue() : route.abort());
  if (lavender) await page.addInitScript(() => localStorage.setItem('vl-theme','lavender'));
  const cad = home+'tools/cad/';
  const open = async selector => phone ? page.tap(selector) : page.press(selector,'Enter');
  await page.goto(origin+home);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('html')).toHaveAttribute('data-theme',lavender ? 'lavender' : 'light');
  const cta = page.locator('.launch');
  await expect(cta).toBeInViewport({ratio:1});
  await expect(page.locator('.proof svg:visible')).toBeInViewport({ratio:0.8});
  assert.ok((await cta.boundingBox()).height >= 44);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
    document.getAnimations().every(a => a.playState !== 'running') &&
    !performance.getEntriesByType('resource').some(r => /\/Sheet\.|\/games\/|googletagmanager/.test(r.name))));
  const contrast = await cta.evaluate(el => {
    const luminance = color => color.match(/\d+/g).slice(0,3).reduce((sum,c,i) => {
      const t = Number(c)/255;
      return sum + [0.2126,0.7152,0.0722][i] * (t <= 0.04045 ? t/12.92 : ((t+0.055)/1.055)**2.4);
    },0);
    const style = getComputedStyle(el);
    const a = luminance(style.color), b = luminance(style.backgroundColor);
    return (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05);
  });
  assert.ok(contrast >= 4.5, 'Launch button contrast '+contrast);
  await open('[data-menu-open]');
  await expect(page.locator('[data-menu-close]')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-menu-open]')).toHaveAttribute('aria-expanded','false');
  await expect(page.locator('[data-menu-open]')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(cta).toBeFocused();
  assert.ok(await cta.evaluate(el => getComputedStyle(el).outlineStyle !== 'none'));
  if (phone) await page.tap('[value="100"]');
  else await page.press('[value="120"]','ArrowLeft');
  await expect(page.locator('.w100')).toBeVisible();
  await page.press('[value="100"]','ArrowRight');
  await expect(page.locator('.w120')).toBeVisible();
  for (const w of [100,120]) {
    const centers = await page.locator('.w'+w+' [data-center]').evaluateAll(nodes => nodes.map(n => n.dataset.center));
    assert.deepEqual(centers,['15,15',w-15+',15','15,60',w-15+',60']);
  }
  await open('.launch');
  await expect(page).toHaveURL(origin+cad);
  await page.selectOption('#tool','plate');
  await open('#entry button');
  await page.fill('#entry [name=w]','120');
  await open('#entry button');
  const download = async id => {
    const event = page.waitForEvent('download');
    await open(id);
    return readFile(await (await event).path());
  };
  const bytes = await download('#save');
  const plate = JSON.parse(bytes).items[0];
  assert.deepEqual(plate.v,[0,0,120,75,10,15,15]);
  assert.deepEqual(plateParts(plate).slice(1).map(i => i.v),[[15,15,10],[105,15,10],[15,60,10],[105,60,10]]);
  await page.fill('#entry [name=w]','100');
  await open('#entry button');
  await page.setInputFiles('#file',{name:'plate.json',mimeType:'application/json',buffer:bytes});
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('vertice.draft.v3')).items[0].v[2])).toBe(120);
  assert.equal((await download('#pdf')).subarray(0,5).toString(),'%PDF-');
  await page.goto(origin+home);
  const obs = home === '/' ? '/en/observatory/' : '/observatorio/';
  await open(`.workshop-row a[href="${obs}"]`);
  await open('.read[href="./github-cli-eventos-pr/"]');
  await expect(page.locator('.byline time')).toBeVisible();
  await expect(page.locator('.sources a').first()).toHaveAttribute('href',/^https:\/\/github\.blog\//);
  await page.goto(origin+home);
  await open('.workshop-row a[href="/raio-x-vendas/"]');
  await expect(page.locator('#potential')).toHaveText(/2\.880/);
  await page.fill('#ticket','600');
  await expect(page.locator('#potential')).toHaveText(/1\.440/);
  assert.deepEqual(errors,[]);
  await page.close();
}

export async function verifyDiscovery(browser) {
  await inspectBuild(browser);
  for (const home of ['/','/pt/']) {
    const page = await browser.newPage({javaScriptEnabled:false,viewport:{width:360,height:800}});
    await page.goto(origin+home);
    await expect(page.locator('.launch')).toHaveAttribute('href',home+'tools/cad/');
    await page.click('[value="100"]');
    await expect(page.locator('.w100')).toBeVisible();
    await page.goto(origin+home+'tools/cad/guide/');
    const sample = await page.locator('[download]').getAttribute('href');
    assert.deepEqual((await (await page.request.get(origin+sample)).json()).items[0].v,[0,0,120,75,10,15,15]);
    await page.close();
    for (const width of [360,1440]) for (const lavender of [false,true]) await journey(browser,home,width,lavender);
  }
  console.log('No-JS plate controls and eight home → CAD, research and diagnostic journeys passed.');
}
