import { test, expect } from '@playwright/test';
import { join } from 'node:path';

test('Minimal commercial release: real mobile and desktop navigation, no trackers, local simulator', async ({ page, request }) => {
  const { mkdtemp, mkdir, rm, readFile } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { resolve, extname, sep } = await import('node:path');
  const { execFileSync } = await import('node:child_process');
  const { createServer } = await import('node:http');
  const folder = await mkdtemp(join(tmpdir(), 'vertice-vitrine-browser-'));
  const release = join(folder, 'published');
  execFileSync(process.execPath, ['scripts/build-release.mjs', release]);
  const types = { '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.css':'text/css', '.webp':'image/webp', '.woff2':'font/woff2', '.txt':'text/plain' };
  const server = createServer(async (req, res) => {
    try {
      let path = new URL(req.url, 'http://localhost').pathname;
      if (path.endsWith('/')) path += 'index.html';
      const file = resolve(release, '.' + path);
      if (!file.startsWith(release + sep)) throw Error('outside release');
      res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream');
      res.end(await readFile(file));
    } catch {
      res.statusCode = 404;
      res.setHeader('Content-Type','text/html; charset=utf-8');
      res.end(await readFile(join(release,'404.html')));
    }
  });
  await new Promise(done => server.listen(0,'127.0.0.1',done));
  const base = 'http://127.0.0.1:' + server.address().port;
  const outbound = [];
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*',route => {
    if (!route.request().url().startsWith(base+'/')) {
      outbound.push(route.request().url());
      return route.abort();
    }
    return route.continue();
  });
  await page.addInitScript(() => { window.open = url => { window.contactDraft = url; }; });
  await mkdir('docs/design', {recursive:true});
  try {
    for (const [width,height] of [[320,800],[360,800],[1440,900]]) {
      await page.setViewportSize({width,height});
      await page.goto(base+'/');
      await expect(page.getByRole('heading',{level:1})).toContainText('Seu site e seu WhatsApp prontos para receber clientes.');
      const primary=page.getByRole('link',{name:'Conversar grátis pelo WhatsApp',exact:false});
      await expect(primary).toHaveAttribute('href',/^https:\/\/wa\.me\/5541997857043/);
      const box=await primary.boundingBox();expect(box.y+box.height).toBeLessThanOrEqual(height);
      await expect(page.getByRole('link',{name:'Explorar Academy',exact:false})).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await page.screenshot({path:'docs/design/home-vitrine-release-'+width+'x'+height+'.png',fullPage:true,animations:'disabled'});
      await page.getByText('Ver todos os serviços', {exact:false}).click();
      await expect(page).toHaveURL(base+'/solucoes/');
      await expect(page.getByRole('heading',{level:1})).toContainText('Você já investe em anúncios');
      await expect(page.getByText('Outras ferramentas do laboratório e o portfólio completo: temporariamente em manutenção.')).toBeVisible();
      await page.evaluate(async () => { await Promise.all(Array.from(document.images, img => {img.loading='eager';return img.decode()})); await document.fonts.ready; });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await page.getByRole('link',{name:'Fazer diagnóstico gratuito'}).click();
      await expect(page).toHaveURL(base+'/raio-x-vendas/');
      await expect(page.locator('#potential')).toContainText('2.880');
      await page.locator('#ticket').fill('600');
      await expect(page.locator('#potential')).toContainText('1.440');
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await page.locator('#whats').click();
      const draft=await page.evaluate(() => window.contactDraft);
      expect(new URL(draft).hostname).toBe('wa.me');
      expect(new URL(draft).searchParams.get('text')).toContain('simulação hipotética');
      await page.getByRole('link',{name:'Voltar aos serviços'}).first().click();
      await expect(page).toHaveURL(base+'/solucoes/');
    }
    for (const closed of ['/crm/','/n1/','/pt/','/klein/','/studio/','/en/']) {
      expect((await request.get(base+closed)).status()).toBe(404);
    }
    const editorial=await request.get(base+'/observatorio/');
    expect(editorial.status()).toBe(200);
    expect(await editorial.text()).toContain('Vértice Intelligence');
    const issue=await request.get(base+'/observatorio/observatorio-dezembro-2026/');
    expect(issue.status()).toBe(200);
    expect(await issue.text()).toContain('Seis mudanças de dezembro');
    expect(outbound).toEqual([]);
    expect(errors).toEqual([]);
  } finally {
    await new Promise(done=>server.close(done));
    await rm(folder,{recursive:true,force:true});
  }
});
