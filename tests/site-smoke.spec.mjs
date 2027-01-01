import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const origin = process.env.SITE_TEST_ORIGIN || 'http://127.0.0.1:8765';
const routes = [
  '/',
  '/klein/',
  '/horoscopo/',
  '/n1/',
  '/n1/equipe/',
  '/n1/etiquetas/',
  '/n1/visao/',
  '/n1/visao/fotos/',
  '/tuning/',
  '/raio-x-vendas/',
  '/privacy/',
  '/estudos/mecatronica/'
];

function builtHtmlRoutes(directory = 'dist') {
  const result = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) result.push(...builtHtmlRoutes(path));
    else if (entry.isFile() && entry.name.endsWith('.html') && entry.name !== '404.html') {
      const rel = relative('dist', path).split(sep).join('/');
      result.push(rel === 'index.html' ? '/' : rel.endsWith('/index.html') ? '/' + rel.slice(0, -'index.html'.length) : '/' + rel);
    }
  }
  return result;
}

function isMetaRefreshRoute(route) {
  const file = route === '/' ? join('dist', 'index.html') : join('dist', route.slice(1), 'index.html');
  return /<meta\b[^>]*http-equiv=["']?refresh/i.test(readFileSync(file, 'utf8'));
}

test('White and purple default under both OS schemes, including old dark preference', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vl-theme', 'dark'));
  const themeRoutes = ['/', '/pt/', '/perps/', '/crm/', '/games/', '/games/embercrown/', '/klein/', '/n1/'];
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: scheme });

    for (const route of themeRoutes) {
      const response = await page.goto(origin + route, { waitUntil: 'domcontentloaded' });
      expect(response?.status(), route + ' in ' + scheme).toBe(200);
      await expect(page.locator('body')).toHaveClass(/\bvl-themed\b/);
      await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
      await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#FFFFFF');
      const accent = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--vl-color-accent').trim());
      expect(accent.toLowerCase(), route).toBe('#622eb0');
      // The CRM intentionally uses its isolated shell rather than shared navigation.
      if (route !== '/crm/') await expect(page.locator('.vl-wordmark span')).toHaveCSS('color', 'rgb(98, 46, 176)');
      await expect(page.locator('[data-vl-theme]')).toHaveCount(1);
    }
  }
});

for (const route of routes) {
  test('HTML and main heading load: ' + route, async ({ page }) => {
    const exceptions = [];
    page.on('pageerror', error => exceptions.push(error.message));
    const response = await page.goto(origin + route, {
      waitUntil: 'domcontentloaded',
      timeout: 45000
    });
    expect(response?.status(), route).toBe(200);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toBeVisible();
    expect(exceptions, 'JavaScript errors on ' + route).toEqual([]);
  });
}

test('N1 address training keeps alerts readable and exports both events at 360px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.route('https://cdn.jsdelivr.net/npm/jsqr@*/**', route => route.abort());
  const response = await page.goto(origin + '/n1/visao/?treino=endereco', { waitUntil: 'domcontentloaded' });
  expect(response?.status()).toBe(200);

  const result = page.locator('#result');
  const comparison = page.locator('#compare');
  const exportCsv = page.getByRole('button', { name: 'Exportar eventos CSV', exact: true });
  const assertReadable = async stage => {
    const ratios = await page.locator('#result, #compare').evaluateAll(nodes => {
      const luminance = css => {
        const rgb = /^rgb\(([\d.]+),\s*([\d.]+),\s*([\d.]+)\)$/.exec(css);
        if (!rgb) throw Error('Expected an opaque RGB color, got ' + css);
        const [r, g, b] = rgb.slice(1).map(channel => {
          const c = Number(channel) / 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      return nodes.map(node => {
        const { color, backgroundColor } = getComputedStyle(node);
        const [a, b] = [luminance(color), luminance(backgroundColor)];
        return [node.id, (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)];
      });
    });
    expect(ratios).toHaveLength(2);
    for (const [id, ratio] of ratios) expect(ratio, '#' + id + ' at ' + stage).toBeGreaterThanOrEqual(4.5);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), stage).toBeLessThanOrEqual(360);
  };

  await expect(exportCsv).toBeDisabled();
  await assertReadable('initial');
  await page.getByRole('button', { name: 'Ler peça SKU-001', exact: true }).click();
  await expect(result).toContainText('Peça selecionada: SKU-001');
  await page.getByRole('button', { name: 'Ler prateleira A1', exact: true }).click();
  await expect(result).toContainText('LOCAL CORRETO');
  await expect(comparison).toContainText('Local lido: Prat. A1');
  await expect(exportCsv).toBeDisabled();
  await assertReadable('A1');
  await page.getByRole('button', { name: 'Ler prateleira A2', exact: true }).click();
  await expect(result).toContainText('FERRAMENTA NO LOCAL ERRADO');
  await expect(comparison).toContainText('Local esperado: Prat. A1');
  await expect(comparison).toContainText('Local lido: Prat. A2');
  await expect(page.locator('#practice-result')).toContainText('Treino concluído');
  await assertReadable('A2');
  await expect(exportCsv).toBeEnabled();

  const [download] = await Promise.all([page.waitForEvent('download'), exportCsv.press('Enter')]);
  expect(download.suggestedFilename()).toBe('treino-endereco-n1.csv');
  const rows = readFileSync(await download.path(), 'utf8').replace(/^\uFEFF/, '').trimEnd().split(/\r?\n/);
  expect(rows).toHaveLength(3);
  expect(rows[0]).toBe('"data_iso";"evento";"codigo";"detalhes"');
  expect(rows[1]).toContain(';"LOCAL_OK";"SKU-001";"Posição confirmada: Prat. A1"');
  expect(rows[2]).toContain(';"LOCAL_DIVERGENTE";"SKU-001";"Esperado: Prat. A1 | Lido: Prat. A2"');
});

test('Legacy global navigation is replaced while section navigation stays', async ({ page }) => {
  const opsec = await page.goto(origin + '/privacy/', { waitUntil:'domcontentloaded' });
  expect(opsec?.status()).toBe(200);
  await expect(page.locator('header[data-vl-header]')).toHaveCount(1);
  await expect(page.locator('nav.vl-nav[aria-label="Menu da Vértice"]')).toHaveCount(0);
  await expect(page.getByRole('navigation', { name:'Seções do OPSEC Lab' })).toBeVisible();

  const circuit = await page.goto(origin + '/estudos/mecatronica/circuitos/', { waitUntil:'domcontentloaded' });
  expect(circuit?.status()).toBe(200);
  await expect(page.locator('header[data-vl-header]')).toHaveCount(1);
  await expect(page.locator('nav.vl-nav[aria-label="Navegação"]')).toBeVisible();
});

test('Bilingual CAD entry preserves the inspection demos and public directory', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vertice_measurement_consent_v2', 'none'));
  for (const t of [
    { route:'/', width:360, h1:'Draw a part in your browser.', theme:'dark' },
    { route:'/pt/', width:1440, h1:'Desenhe uma peça no navegador.', theme:'light' },
  ]) {
    await page.setViewportSize({ width:t.width, height:900 });
    await page.emulateMedia({ colorScheme:t.theme });
    await page.goto(origin + t.route);
    await expect(page.getByRole('heading', { level:1 })).toHaveText(t.h1);
    await expect(page.locator('inspection-sheet')).toBeVisible();
    await expect(page.locator('.home-copy h1')).toHaveCSS('font-family', /Instrument Serif/);
    await expect(page.locator('.sheet-head')).toContainText(/Fictional data|Dados fictícios/);
    await expect(page.locator('.workshop-row')).toHaveCount(5);
    await expect(page.locator('a[href="/crm/"]')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(t.width);
    for (const href of ['/solucoes/','/raio-x-vendas/','/en/','/estudos/mecatronica/','/en/lab/','/games/','/pt/catalogo/',t.route+'tools/cad/']) {
      await expect(page.locator(`.vl-home a[href="${href}"]`), href).toHaveCount(1);
    }
  }
});

test('Critical public destinations return successfully', async ({ request }) => {
  for (const route of [
    '/en/observatory/', '/observatorio/', '/solucoes/', '/raio-x-vendas/',
    '/en/', '/estudos/mecatronica/', '/en/lab/', '/games/', '/crm/', '/agentic-commerce/'
  ]) {
    const response = await request.get(origin + route);
    expect(response.status(), route).toBe(200);
  }
});

test('Shared menu stays one row and supports language, theme, focus trap and Escape', async ({ page }) => {
  await page.setViewportSize({ width:360, height:800 });
  await page.emulateMedia({ colorScheme:'dark' });
  await page.goto(origin + '/pt/');
  const header = page.locator('[data-vl-header]');
  await expect(header).toBeVisible();
  await expect(header.locator('[data-menu-open]')).toHaveText(/Menu/);
  expect(await header.evaluate(node => Math.ceil(node.getBoundingClientRect().height))).toBeLessThanOrEqual(60);
  const opener = page.locator('[data-menu-open]');
  await opener.focus();
  await page.keyboard.press('Enter');
  const dialog = page.locator('[data-menu-sheet]');
  await expect(dialog).toBeVisible();
  await expect(opener).toHaveAttribute('aria-expanded','true');
  for (const label of ['Ferramentas','Observatório','Soluções','Engenharia','Diagnóstico grátis']) {
    await expect(dialog.getByRole('link',{name:new RegExp(label)})).toBeVisible();
  }
  await expect(dialog.getByRole('link',{name:'EN',exact:true})).toHaveAttribute('hreflang','en');
  await expect(dialog.getByRole('link',{name:'PT',exact:true})).toHaveAttribute('hreflang','pt-BR');
  await dialog.locator('[data-menu-close]').focus();
  await page.keyboard.press('Shift+Tab');
  const lastFocusable = await page.evaluate(() => document.activeElement?.textContent?.trim());
  expect(lastFocusable).toMatch(/Buscar|CRM|Vértice|Command|Comando/i);
  await page.keyboard.press('Tab');
  await expect(dialog.locator('[data-menu-close]')).toBeFocused();
  await dialog.locator('[data-theme-toggle]').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme','lavender');
  expect(await page.evaluate(() => localStorage.getItem('vl-theme'))).toBe('lavender');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(245, 238, 255)');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
  await expect(opener).toHaveAttribute('aria-expanded','false');
  await page.goto(origin + '/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'lavender');
  await page.locator('[data-menu-open]').click();
  await page.getByRole('button', { name:'Use white background' }).click();
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
});

test('Skip link moves keyboard focus to the main content', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vertice_measurement_consent_v2', 'none'));
  await page.goto(origin + '/pt/');
  const skip = page.locator('a.skip[href="#conteudo"]');
  await page.keyboard.press('Tab');
  await expect(skip).toBeFocused();
  expect(await skip.evaluate(node => node.getBoundingClientRect().top)).toBeGreaterThanOrEqual(0);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#conteudo$/);
  await expect(page.locator('#conteudo')).toBeFocused();
});

test('Mechatronics page fits the 673px mobile breakpoint', async ({ page }) => {
  await page.setViewportSize({ width:673, height:900 });
  for (const scheme of ['light','dark']) {
    await page.emulateMedia({ colorScheme:scheme });
    await page.goto(origin + '/estudos/mecatronica/');
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${scheme} theme`).toBeLessThanOrEqual(673);
  }
});

test('All built pages fit a 360px viewport in both themes', async ({ page }) => {
  test.setTimeout(180000);
  const pages = builtHtmlRoutes();
  expect(pages.length).toBeGreaterThan(40);
  await page.setViewportSize({ width:360, height:800 });
  await page.addInitScript(() => localStorage.setItem('vertice_measurement_consent_v2', 'none'));
  for (const theme of ['light','lavender']) {
    await page.goto(origin + '/');
    await page.evaluate(value => localStorage.setItem('vl-theme', value), theme);
    for (const route of pages) {
      const response = await page.goto(origin + route, { waitUntil:'domcontentloaded', timeout:45000 });
      expect(response?.status(), `${route} (${theme})`).toBe(200);
      if (isMetaRefreshRoute(route)) {
        await page.waitForURL(url => url.pathname !== route, { timeout:10000 });
      }
      const width = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(width, `${route} overflows at 360px (${theme})`).toBeLessThanOrEqual(360);
    }
  }
});

test('Product visual layer is scoped, responsive and keeps the commercial links reachable', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vertice_measurement_consent_v2', 'none'));
  for (const width of [375, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(origin + '/pt/catalogo/');
    await expect(page.locator('.vt-eyebrow')).toBeVisible();
    await expect(page.locator('link[href="/assets/terminal-design.css"]')).toHaveCount(1);
    await expect(page.getByRole('link', { name: 'Abrir Raio-X de Vendas' })).toBeVisible();
    const homeStyles = await page.evaluate(() => ({
      grid: getComputedStyle(document.body).backgroundSize,
      cardRadius: getComputedStyle(document.querySelector('.vl-home .card')).borderRadius,
      headingFont: getComputedStyle(document.querySelector('.vl-home h1')).fontFamily,
      scrollWidth: document.documentElement.scrollWidth
    }));
    expect(homeStyles.grid).toBe('auto');
    expect(homeStyles.cardRadius).toBe('4px');
    expect(homeStyles.headingFont).toContain('Space Grotesk');
    expect(homeStyles.scrollWidth).toBeLessThanOrEqual(width);

    await page.goto(origin + '/solucoes/');
    await expect(page.locator('body')).toHaveClass(/vl-marketing/);
    await expect(page.getByRole('link', { name: 'Fazer diagnóstico gratuito' })).toBeVisible();
    const marketingStyles = await page.evaluate(() => ({
      cardRadius: getComputedStyle(document.querySelector('.pricing .box')).borderRadius,
      headingFont: getComputedStyle(document.querySelector('main h1')).fontFamily,
      scrollWidth: document.documentElement.scrollWidth
    }));
    expect(marketingStyles.cardRadius).toBe('4px');
    expect(marketingStyles.headingFont).toContain('Space Grotesk');
    expect(marketingStyles.scrollWidth).toBeLessThanOrEqual(width);
  }

  await page.goto(origin + '/observatorio/');
  await expect(page.locator('link[href="/assets/terminal-design.css"]')).toHaveCount(0);
  await expect(page.locator('h1')).toBeVisible();
});

test('Observatório on mobile keeps its archive usable and favorites persistent', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + '/observatorio/');
  await expect(page.locator('h1')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const search = page.locator('[name=busca]');
  await search.fill('zzzz-no-match');
  await expect(page.locator('#sem-resultados')).toBeVisible();
  await page.locator('#limpar').click();
  const card = page.locator('[data-card="frete-search-console"]');
  await expect(card).toBeVisible();
  await card.locator('[data-save]').click();
  await page.reload();
  await expect(card.locator('[data-save]')).toHaveAttribute('aria-pressed', 'true');
  await card.locator('h3 a').click();
  await expect(page.locator('h1')).toContainText('frete');
  await expect(page.locator('#fontes')).toBeVisible();
});

async function stubGtm(page) {
  const requests = [];
  await page.route('https://www.googletagmanager.com/**', async route => {
    requests.push(route.request().url());
    await route.fulfill({ contentType: 'application/javascript', body: '' });
  });
  return requests;
}

const cookieLabel = (page, en, pt) => new URL(page.url()).pathname === '/' ? en : pt;
const consentDialog = page => page.getByRole('dialog', { name: cookieLabel(page, 'Cookie settings', 'Preferências de cookies') });
const consentSettings = page => page.getByRole('button', { name: cookieLabel(page, 'Cookie settings', 'Preferências de cookies') });
const banner = page => page.getByRole('region', { name: cookieLabel(page, 'Cookie choices', 'Sua privacidade importa') });
const personalize = page => banner(page).getByRole('button', { name: cookieLabel(page, 'Customize', 'Personalizar') });
const reject = scope => scope.getByRole('button', { name: cookieLabel(scope.page(), 'Reject optional', 'Recusar opcionais') });
const accept = scope => scope.getByRole('button', { name: cookieLabel(scope.page(), 'Accept all', 'Aceitar todos') });
const save = page => consentDialog(page).getByRole('button', { name: cookieLabel(page, 'Save choices', 'Salvar escolhas') });
const siteEvents = page => page.evaluate(() => window.dataLayer.filter(item => item.event?.startsWith('vl_')));

test('GTM waits for consent, persists rejection and stops loading after revocation', async ({ page }) => {
  const requests = await stubGtm(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + '/solucoes/');
  const dialog = consentDialog(page);
  await expect(banner(page)).toBeVisible();
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  expect(requests).toEqual([]);
  await personalize(page).click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel('Analytics')).not.toBeChecked();
  await expect(dialog.getByLabel('Publicidade')).not.toBeChecked();
  expect(await page.evaluate(() => Array.from(window.dataLayer[0]))).toEqual([
    'consent', 'default', {
      analytics_storage: 'denied', ad_storage: 'denied',
      ad_user_data: 'denied', ad_personalization: 'denied'
    }
  ]);
  await reject(dialog).click();
  await page.reload();
  await expect(dialog).toBeHidden();
  await expect(banner(page)).toBeHidden();
  expect(requests).toEqual([]);
  await consentSettings(page).click();
  await dialog.getByLabel('Analytics').check();
  await save(page).click();
  await expect.poll(() => requests).toEqual(['https://www.googletagmanager.com/gtm.js?id=GTM-MPTCNSL9']);
  expect(await siteEvents(page)).toEqual([
    { event: 'vl_page_view', route: '/solucoes/', page_location: origin + '/solucoes/', page_referrer: '' }
  ]);
  await consentSettings(page).click();
  await Promise.all([page.waitForEvent('load'), reject(dialog).click()]);
  await expect(consentSettings(page)).toBeVisible();
  expect(requests).toHaveLength(1);
  expect(await siteEvents(page)).toEqual([]);
});

test('Ads-only emits only the landing-page event and respects excluded routes', async ({ page }) => {
  const requests = await stubGtm(page);
  await page.goto(origin + '/');
  const dialog = consentDialog(page);
  await personalize(page).click();
  await dialog.getByLabel('Advertising').check();
  await save(page).click();
  await expect.poll(() => requests.length).toBe(1);
  expect(await siteEvents(page)).toEqual([{ event: 'vl_ads_page_view', route: '/' }]);
  for (const route of ['/tuning/', '/raio-x-vendas/']) {
    await page.goto(origin + route);
    expect(await siteEvents(page)).toEqual([]);
    expect(requests).toHaveLength(1);
  }
  for (const route of ['/n1/', '/n1/equipe/', '/privacy/', '/politica-de-privacidade/', '/estudos/mecatronica/']) {
    await page.goto(origin + route);
    await expect(page.locator('script[src*="measurement.js"]')).toHaveCount(0);
    expect(requests).toHaveLength(1);
  }
});

test('tool events carry only fixed fields and keep the tool actions working', async ({ page }) => {
  const requests = await stubGtm(page);
  await page.addInitScript(() => {
    localStorage.setItem('vertice_measurement_consent_v2', 'both');
    window.open = url => { window.openedForTest = url; };
  });
  await page.goto(origin + '/raio-x-vendas/');
  await page.locator('#ticket').fill('123456');
  await page.locator('#whats').click();
  expect(await page.evaluate(() => window.openedForTest)).toContain('https://wa.me/');
  expect(await siteEvents(page)).toEqual([
    { event: 'vl_page_view', route: '/raio-x-vendas/', page_location: origin + '/raio-x-vendas/', page_referrer: '' },
    { event: 'vl_contact_intent', route: '/raio-x-vendas/', channel: 'whatsapp', cta: 'whats' }
  ]);
  await page.goto(origin + '/tuning/');
  await page.locator('#btnAnalyze').click();
  expect(await siteEvents(page)).toEqual([
    { event: 'vl_page_view', route: '/tuning/', page_location: origin + '/tuning/', page_referrer: '' },
    { event: 'vl_tool_interaction', route: '/tuning/', tool: 'pre_dyno', action: 'manual_analysis' }
  ]);
  await expect.poll(() => requests.length).toBe(2);
});

test('Accept all starts a single container per document and category changes survive reload', async ({ page }) => {
  const requests = await stubGtm(page);
  await page.goto(origin + '/solucoes/');
  await accept(banner(page)).click();
  await expect.poll(() => requests.length).toBe(1);
  expect((await siteEvents(page)).map(event => event.event)).toEqual(['vl_page_view', 'vl_ads_page_view']);
  await consentSettings(page).click();
  await expect(consentDialog(page).getByRole('checkbox', { name: 'Analytics' })).toBeChecked();
  await expect(consentDialog(page).getByRole('checkbox', { name: 'Publicidade' })).toBeChecked();
  await accept(consentDialog(page)).click();
  expect(requests).toHaveLength(1);
  await consentSettings(page).click();
  await consentDialog(page).getByRole('checkbox', { name: 'Publicidade' }).uncheck();
  await Promise.all([page.waitForEvent('load'), save(page).click()]);
  await expect.poll(() => requests.length).toBe(2);
  expect((await siteEvents(page)).map(event => event.event)).toEqual(['vl_page_view']);
  await page.reload();
  await expect.poll(() => requests.length).toBe(3);
  expect((await siteEvents(page)).map(event => event.event)).toEqual(['vl_page_view']);
  await expect(page.locator('script[src*="googletagmanager.com"]')).toHaveCount(1);
});

test('GTM executes with clean browser fields and a registered campaign after opt-in', async ({ page }) => {
  const requests = [];
  await page.route('https://www.googletagmanager.com/**', async route => {
    requests.push(route.request().headers());
    await route.fulfill({
      contentType: 'application/javascript',
      body: 'window.tagInputs = { url: location.href, from: document.referrer, layer: dataLayer };'
    });
  });
  const clean = origin + '/solucoes/?utm_source=linkedin&utm_medium=organic_social&utm_campaign=revenue-os-piloto-cwb';
  const dirty = clean + '&email=ficticio%40example.invalid&utm_content=texto-livre&gclid=opaque#segredo';
  await page.goto(dirty, { referer: origin + '/?token=sentinela' });
  await expect(page).toHaveURL(dirty);
  expect(requests).toEqual([]);
  await accept(banner(page)).click();
  await expect(page).toHaveURL(clean);
  await expect.poll(() => requests.length).toBe(1);
  expect(requests[0].referer).toBeUndefined();
  await expect.poll(() => page.evaluate(() => window.tagInputs?.url)).toBe(clean);
  const inputs = await page.evaluate(() => window.tagInputs);
  expect(inputs.url).toBe(clean);
  expect(inputs.from).toBe('');
  expect(JSON.stringify(inputs.layer)).not.toMatch(/sentinela|ficticio|texto-livre|segredo|opaque/);
  expect(await siteEvents(page)).toEqual([
    { event: 'vl_page_view', route: '/solucoes/', page_location: clean, page_referrer: '' },
    { event: 'vl_ads_page_view', route: '/solucoes/' }
  ]);
});

test('Free text and duplicate campaign fields are excluded', async ({ page }) => {
  const requests = await stubGtm(page);
  await page.goto(origin + '/?utm_source=linkedin&utm_source=google&utm_medium=cpc&utm_campaign=nome-sobrenome-41999999999');
  await accept(banner(page)).click();
  await expect(page).toHaveURL(origin + '/?utm_medium=cpc');
  await expect.poll(() => requests.length).toBe(1);
  expect((await siteEvents(page))[0].page_location).toBe(origin + '/?utm_medium=cpc');
});

test('A plain known referral origin is available to GA4 without its URL details', async ({ page }) => {
  await stubGtm(page);
  await page.goto(origin + '/', { referer: 'https://www.google.com/' });
  await accept(banner(page)).click();
  expect((await siteEvents(page))[0].page_referrer).toBe('https://www.google.com/');
});

test('Revocation in one tab stops measurement in a second open tab', async ({ page, context }) => {
  await stubGtm(page);
  await page.goto(origin + '/');
  await accept(banner(page)).click();
  const other = await context.newPage();
  const requests = await stubGtm(other);
  await other.goto(origin + '/solucoes/');
  await expect.poll(() => requests.length).toBe(1);
  await consentSettings(page).click();
  await Promise.all([other.waitForEvent('load'), reject(consentDialog(page)).click()]);
  await expect(consentSettings(other)).toBeVisible();
  expect(await siteEvents(other)).toEqual([]);
  expect(requests).toHaveLength(1);
});

for (const width of [320, 375, 390, 768, 1440]) {
  test('Consent and commercial navigation work at ' + width + 'px', async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', entry => { if (entry.type() === 'error') errors.push(entry.text()); });
    await page.setViewportSize({ width, height: 812 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(origin + '/solucoes/');
    await expect(banner(page)).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await personalize(page).focus();
    await page.keyboard.press('Enter');
    const dialog = consentDialog(page);
    await expect(dialog).toBeInViewport({ ratio: 1 });
    await expect(dialog.getByRole('heading')).toBeFocused();
    for (let index = 0; index < 10; index++) {
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => document.activeElement === document.body ||
        !!document.activeElement.closest('dialog[open]'))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(personalize(page)).toBeFocused();
    const cta = page.getByRole('link', { name: 'Fazer diagnóstico gratuito' });
    await cta.scrollIntoViewIfNeeded();
    await cta.click({ trial: true });
    await page.locator('[data-menu-open]').click();
    const siteMenu = page.locator('[data-menu-sheet]');
    await expect(siteMenu.getByRole('link', { name: 'Ferramentas' })).toBeVisible();
    await siteMenu.getByRole('link', { name: 'Ferramentas' }).click({ trial: true });
    await page.keyboard.press('Escape');
    await reject(banner(page)).click();
    await expect(consentSettings(page)).toBeFocused();
    expect(errors).toEqual([]);
  });
}

test('Ads-only can start on an already-clean URL reached from a detailed referrer', async ({ page }) => {
  const requests = await stubGtm(page);
  await page.goto(origin + '/solucoes/', { referer: origin + '/?contact=sentinela' });
  await personalize(page).click();
  await consentDialog(page).getByRole('checkbox', { name: 'Publicidade' }).check();
  await save(page).click();
  await expect.poll(() => requests.length).toBe(1);
  expect(await page.evaluate(() => document.referrer)).toBe('');
  expect(await siteEvents(page)).toEqual([{ event: 'vl_ads_page_view', route: '/solucoes/' }]);
});

for (const width of [320, 375, 390, 768, 1440]) {
  test('Shared navigation, tool layout and catalog routes work at ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: 812 });
    await page.addInitScript(() => localStorage.setItem('vertice_measurement_consent_v2', 'none'));
    for (const route of [
      '/', '/pt/', '/solucoes/', '/raio-x-vendas/', '/tuning/', '/n1/', '/n1/equipe/',
      '/n1/etiquetas/', '/n1/visao/', '/n1/visao/fotos/', '/duelo-bot/',
      '/observatorio/', '/observatorio/frete-search-console/', '/drops/',
      '/radar-ia-cripto/', '/perps/', '/privacy/', '/estudos/mecatronica/'
    ]) {
      await page.goto(origin + route, { waitUntil: 'domcontentloaded' });
      const header = page.locator('[data-vl-header]');
      await expect(header, route).toBeInViewport();
      expect(await page.evaluate(() => document.documentElement.scrollWidth), route).toBeLessThanOrEqual(width);
      const headerBox = await header.boundingBox();
      expect(headerBox.height, route).toBeLessThanOrEqual(65);
      await expect(page.locator('[data-menu-open]'), route).toBeVisible();
    }
    await page.goto(origin + '/pt/');
    const menuButton = page.locator('[data-menu-open]');
    await menuButton.click();
    const siteMenu = page.locator('[data-menu-sheet]');
    await expect(siteMenu).toBeVisible();
    for (const label of ['Ferramentas', 'Observatório', 'Soluções', 'Engenharia', 'Diagnóstico grátis']) {
      const link = siteMenu.getByRole('link', { name: new RegExp(label) });
      await expect(link).toBeVisible();
      const box = await link.boundingBox();
      expect(box.x, label).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, label).toBeLessThanOrEqual(width);
    }
    await page.keyboard.press('Shift+Tab');
    await expect(page.locator('button.vl-key')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(siteMenu).toBeHidden();
    await expect(menuButton).toBeFocused();
    await menuButton.click();
    await siteMenu.getByRole('link', { name: /Ferramentas/ }).click();
    await expect(page).toHaveURL(origin + '/pt/#inspection');
    const diagnostic = page.locator('.workshop-row a[href="/raio-x-vendas/"]').first();
    await diagnostic.scrollIntoViewIfNeeded();
    await expect(diagnostic).toBeInViewport();
    await diagnostic.click();
    await expect(page).toHaveURL(origin + '/raio-x-vendas/');
    await page.locator('#ticket').fill('180');
    await expect(page.locator('#ticket')).toHaveValue('180');
  });
}

test('Revenue OS pilot preserves known tags and omits unrelated input', async ({ page }) => {
  const known = '?utm_source=linkedin&utm_medium=organic_social&utm_campaign=revenue-os-piloto-cwb&extra=sentinel';
  await page.goto(origin + '/solucoes/' + known);
  const diagnostic = page.locator('main a[href*="/raio-x-vendas/"]').first();
  const whatsapp = page.locator('main a[href^="https://wa.me/"]').first();
  expect(new URL(await diagnostic.getAttribute('href')).searchParams.get('utm_source')).toBe('linkedin');
  expect(new URL(await whatsapp.getAttribute('href')).searchParams.get('text')).toContain('Origem da campanha: linkedin');
  expect(await whatsapp.getAttribute('href')).not.toContain('sentinel');

  await page.goto(origin + '/solucoes/' + known.replace('linkedin', 'unknown'));
  await expect(diagnostic).toHaveAttribute('href', '/raio-x-vendas/');
  expect(new URL(await whatsapp.getAttribute('href')).searchParams.get('text')).not.toContain('Origem da campanha');
});

test('Revenue OS links Soluções to Raio-X and offers a clean WhatsApp draft', async ({ page }) => {
  const requests = await stubGtm(page);
  await page.addInitScript(() => {
    window.open = url => { window.openedForTest = url; };
  });
  const tags = 'utm_source=linkedin&utm_medium=organic_social&utm_campaign=revenue-os-piloto-cwb';
  const sensitive = '&email=sentinela%40example.invalid&tel=41999999999&utm_content=texto-livre';
  await page.goto(origin + '/solucoes/?' + tags + sensitive);
  await accept(banner(page)).click();
  await expect(page).toHaveURL(origin + '/solucoes/?' + tags);
  await page.getByRole('link', { name: 'Fazer diagnóstico gratuito' }).click();
  await expect(page).toHaveURL(origin + '/raio-x-vendas/?' + tags);
  await page.locator('#whats').click();
  const draft = new URL(await page.evaluate(() => window.openedForTest)).searchParams.get('text');
  expect(draft).toContain('linkedin / organic_social / revenue-os-piloto-cwb');
  const events = await siteEvents(page);
  expect(events.find(item => item.event === 'vl_page_view').page_location).toBe(origin + '/raio-x-vendas/?' + tags);
  expect(events.find(item => item.event === 'vl_contact_intent')).toEqual({
    event: 'vl_contact_intent', route: '/raio-x-vendas/', channel: 'whatsapp', cta: 'whats'
  });
  expect(draft + JSON.stringify(events)).not.toMatch(/sentinela|41999999999|texto-livre/);
  await expect.poll(() => requests.length).toBe(2);
});

test('Raio-X discards unregistered and repeated attribution fields before opt-in', async ({ page }) => {
  const requests = await stubGtm(page);
  await page.addInitScript(() => {
    window.open = url => { window.openedForTest = url; };
  });
  const campaign = '&utm_campaign=revenue-os-piloto-cwb&utm_medium=organic_social';
  for (const query of ['utm_source=nome-41999999999', 'utm_source=linkedin&utm_source=sentinela']) {
    await page.goto(origin + '/raio-x-vendas/?' + query + campaign);
    await reject(banner(page)).click();
    await page.locator('#whats').click();
    const draft = new URL(await page.evaluate(() => window.openedForTest)).searchParams.get('text');
    expect(draft).toContain('Origem da visita: não informada');
    expect(draft).not.toMatch(/sentinela|41999999999|revenue-os-piloto-cwb/);
    expect(await siteEvents(page)).toEqual([]);
    expect(requests).toEqual([]);
    await page.evaluate(() => localStorage.removeItem('vertice_measurement_consent_v2'));
  }
});

test('Homepage prioritizes Drops and Observatório while preserving featured business tools', async ({ page }) => {
  await page.goto(origin + '/pt/catalogo/');
  const groups = page.locator('.catalog > .tool-group');
  await expect(groups.first().locator('h2')).toHaveText('Recursos e pesquisa');
  await expect(groups.first().locator('.card h3')).toHaveText(['Vértice Drops', 'Observatório', 'Astro Lab — mapa natal']);
  await expect(groups.first().locator('a[href="/drops/"]')).toHaveCount(1);
  await expect(groups.first().locator('a[href="/observatorio/"]')).toHaveCount(1);
  const business = groups.filter({ has: page.getByRole('heading', { name: 'Negócios e operação' }) });
  await expect(business).toHaveCount(1);
  await expect(business.locator('a[href="/raio-x-vendas/"]')).toHaveCount(1);
  await expect(business.locator('a[href="/n1/"]')).toHaveCount(1);
});

test('Leo Klein portfolio keeps its own styles, honest proof and responsive layout', async ({ page }) => {
  for (const width of [320, 375, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 860 });
    await page.goto(origin + '/klein/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByRole('link', { name: /Solicitar proposta/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /Ver projetos publicados/i })).toBeVisible();
    await expect(page.locator('.kl-terminal-badge')).toHaveText('DADOS FICTÍCIOS');
    await expect(page.locator('link[href="/assets/klein.css"]')).toHaveCount(1);
    await expect(page.locator('script[src*="measurement.js"]')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const nav = page.locator('[data-vl-header]');
    await expect(nav).toBeInViewport();
    const menu = page.locator('[data-menu-open]');
    await menu.click();
    await expect(page.locator('[data-menu-sheet]').getByRole('link', { name: /Ferramentas/ })).toBeVisible();
    await page.keyboard.press('Escape');
  }

  await page.goto(origin + '/pt/catalogo/');
  const founder = page.locator('.vl-home .vt-founder');
  await expect(founder.getByRole('link', { name: /Ver portfólio e serviços/i })).toHaveAttribute('href', '/klein/');
  await founder.getByRole('link', { name: /Ver portfólio e serviços/i }).click();
  await expect(page).toHaveURL(origin + '/klein/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Criativos para vender');
});


test('Astro Lab creates a natal reading without sending birth data', async ({ page }) => {
  const outbound = [];
  await page.route('https://cdn.jsdelivr.net/npm/astronomy-engine@2.1.19/+esm', route =>
    route.fulfill({
      status: 200,
      contentType: 'application/javascript',
      headers: { 'access-control-allow-origin': '*' },
      body: [
        'export const Body = { Moon: "Moon", Mercury: "Mercury", Venus: "Venus", Mars: "Mars", Jupiter: "Jupiter", Saturn: "Saturn", Uranus: "Uranus", Neptune: "Neptune", Pluto: "Pluto" };',
        'export function SunPosition() { return { elon: 290 }; }',
        'export function EclipticLongitude() { throw Error("Heliocentric API must not be called"); }',
        'export function EclipticGeoMoon() { return { lon: 263.47 }; }',
        'export function GeoVector(body) { return { body }; }',
        'export function Ecliptic(vector) { return { elon: ({ Mercury: 225.3, Venus: 221.24, Mars: 314.56, Jupiter: 105.32, Saturn: 72.76, Uranus: 321.04, Neptune: 306.25, Pluto: 254.36 })[vector.body] }; }',
        'export function SiderealTime() { return 10; }'
      ].join('\n')
    }));
  page.on('request', req => {
    if (req.method() !== 'GET') outbound.push(req.url());
  });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(origin + '/horoscopo/');
  await expect(page.getByRole('heading', { name: /O céu tem coordenadas/ })).toBeVisible();
  await page.locator('#person').fill('Teste Privado');
  await page.locator('#birth-date').fill('2000-01-01');
  await page.locator('#birth-time').fill('12:00');
  await page.locator('#place').selectOption('-25.4284,-49.2733');
  await expect(page.locator('#utc-offset')).toHaveValue('-2');
  await page.getByRole('button', { name: /Calcular meu mapa/ }).click();
  await expect(page.locator('#result')).toBeVisible();
  await expect(page.locator('#big-three .sign-card')).toHaveCount(3);
  await expect(page.locator('#map-title')).toHaveText('Mapa natal de Teste Privado');
  await expect(page.locator('#reading-title')).toHaveText('Seu céu de hoje');
  await expect(page.locator('#wheel text')).not.toHaveCount(0);
  expect(outbound).toEqual([]);
  expect(await page.evaluate(() => localStorage.getItem('vertice-astro-birth-v1'))).toBeNull();
  await page.locator('#save').click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('vertice-astro-birth-v1'))).not.toBeNull();
  await page.reload();
  await expect(page.locator('#person')).toHaveValue('Teste Privado');
  await page.locator('#unknown-time').check();
  await page.getByRole('button', { name: /Calcular meu mapa/ }).click();
  await expect(page.locator('#time-caveat')).toContainText('Ascendente e casas omitidos');
  await page.locator('#clear').click();
  expect(await page.evaluate(() => localStorage.getItem('vertice-astro-birth-v1'))).toBeNull();
  await expect(page.locator('#result')).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});


test('Astro Lab matches independent geocentric positions and historical DST with a public date fixture', async ({ page }) => {
  await page.goto(origin + '/horoscopo/');
  // Public astronomical reference day, distinct from any personal birth record.
  await page.locator('#birth-date').fill('2001-11-16');
  await page.locator('#birth-time').fill('09:00');
  await page.locator('#place').selectOption('-25.4284,-49.2733');
  await expect(page.locator('#utc-offset')).toHaveValue('-2');
  await expect(page.locator('#utc-offset')).toHaveAttribute('readonly');
  await page.getByRole('button', { name: /Calcular meu mapa/ }).click();
  await expect(page.locator('#result')).toBeVisible({ timeout: 45000 });
  await expect(page.locator('#big-three .sign')).toHaveText(['Escorpião', 'Sagitário', 'Capricórnio']);
  const placements = page.locator('#planets .planet-row');
  await expect(placements.nth(2)).toContainText('Mercúrio');
  await expect(placements.nth(2)).toContainText('Escorpião');
  await expect(placements.nth(4)).toContainText('Aquário');
  await expect(page.locator('#planets')).not.toContainText('Touro 25.2°');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1280);
});

test('CRM operator can create, edit, filter and reopen a lead on mobile', async ({ page }) => {
  test.skip(process.env.SITE_TEST_ORIGIN && !process.env.SITE_TEST_ORIGIN.includes('127.0.0.1'), 'Uses synthetic data on the local site');
  await page.setViewportSize({ width: 375, height: 812 });
  const rows = new Map();
  const exceptions = [];
  page.on('pageerror', error => exceptions.push(error.message));
  let signedIn = false;
  await page.route('https://api.verticelabs.me/v1/**', async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname.slice(3);
    const method = request.method();
    if (path === '/account/sessions/email') {
      expect(request.postDataJSON().email).toBe('admin@verticelabs.me');
      signedIn = true;
      return route.fulfill({ status: 201, json: {} });
    }
    if (!signedIn) return route.fulfill({ status: 401, json: {} });
    if (path === '/account/sessions/current') {
      signedIn = false;
      return route.fulfill({ status: 204 });
    }
    if (path === '/account') return route.fulfill({ json: {} });
    if (method === 'POST') {
      const { rowId, data } = request.postDataJSON();
      rows.set(rowId, { $id: rowId, ...data });
      return route.fulfill({ status: 201, json: rows.get(rowId) });
    }
    const id = path.split('/').at(-1);
    if (id === 'rows') return route.fulfill({ json: { rows: [...rows.values()] } });
    if (method === 'PATCH') Object.assign(rows.get(id), request.postDataJSON().data);
    return route.fulfill({ json: rows.get(id) });
  });
  await page.goto(origin + '/crm/');
  await expect(page.locator('#workspace')).toBeHidden();
  await page.getByLabel('Usuário ou e-mail').fill('admin');
  await page.getByLabel('Senha').fill('synthetic-test-password');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.getByRole('button', { name: 'Novo lead' }).click();
  await page.getByLabel('Empresa').fill('Empresa de teste');
  await page.getByLabel('WhatsApp').fill('41 99999-0000');
  await page.getByRole('button', { name: 'Salvar dados' }).click();
  await expect(page.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute('href', 'https://wa.me/5541999990000');
  await page.getByRole('button', { name: 'Editar dados' }).click();
  await page.getByLabel('Empresa').fill('Empresa revisada');
  await page.getByRole('button', { name: 'Salvar dados' }).click();
  await expect(page.locator('#company')).toHaveText('Empresa revisada');
  await page.locator('#pipeline [name="stage"]').selectOption('Qualificado');
  await page.getByLabel('Retorno',{exact:true}).fill('2026-12-01');
  await page.getByLabel('Registrar contato').fill('Contato de teste');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.locator('#history')).toContainText('Contato de teste');
  await page.reload();
  await page.getByLabel('Buscar lead').fill('revisada');
  await page.locator('#stage-filter').selectOption('Perdido');
  await expect(page.locator('#leads tr')).toHaveCount(0);
  await page.locator('#stage-filter').selectOption('Qualificado');
  await page.getByRole('button', { name: 'Empresa revisada' }).click();
  await expect(page.getByLabel('Retorno',{exact:true})).toHaveValue('2026-12-01');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.getByRole('button', { name: 'Sair' }).click();
  await expect(page.locator('#login')).toBeVisible();
  await expect(page.locator('#leads tr')).toHaveCount(0);
  expect(exceptions).toEqual([]);
});

test('an unconfigured container leaves measurement dormant', async ({page}) => {
  await page.route('**/assets/measurement.js', async route => {
    const response = await route.fetch();
    // The minifier can rename the variable and change string quotes.
    const source = await response.text();
    const container = /["']GTM-[A-Z0-9]+["']/g;
    expect(source.match(container)).toHaveLength(1);
    const body = source.replace(container, "''");
    expect(body).not.toMatch(container);
    await route.fulfill({response, body});
  });
  await page.goto(origin + '/solucoes/');
  await expect(page.locator('.vl-consent')).toHaveCount(0);
  expect(await page.evaluate(() => window.dataLayer)).toBeUndefined();
});


test('CRM recovers from a temporary account request failure without exposing leads', async ({ page }) => {
  let attempts = 0;
  await page.route('https://api.verticelabs.me/v1/account', async route => {
    if (route.request().method() === 'OPTIONS') {
      return route.fulfill({status: 204, headers: {
        'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true',
        'access-control-allow-methods': 'GET, OPTIONS', 'access-control-allow-headers': 'content-type,x-appwrite-project'
      }});
    }
    attempts++;
    await route.fulfill({status: attempts === 1 ? 503 : 401, contentType: 'application/json',
      headers: {'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true'},
      body: '{}'});
  });
  await page.goto(origin + '/crm/');
  await expect(page.locator('#login')).toBeVisible();
  await expect(page.locator('#status')).toHaveText('Entre com sua conta autorizada.');
  await expect(page.locator('#workspace')).toBeHidden();
  expect(attempts).toBe(2);
});

test('CRM leaves a recovery control available after persistent network failure', async ({ page }) => {
  await page.route('https://api.verticelabs.me/v1/account', route => route.abort('failed'));
  await page.goto(origin + '/crm/');
  await expect(page.locator('#status')).toContainText('Não foi possível verificar a sessão');
  await expect(page.getByRole('button', {name: 'Tentar novamente'})).toBeVisible();
  await expect(page.locator('#login')).toBeVisible();
  await expect(page.locator('#workspace')).toBeHidden();
});


test('Mobile recovery mirrors the original calculator without changing WhatsApp summary', async ({page}) => {
  await page.setViewportSize({width:375,height:812});
  await page.addInitScript(() => localStorage.setItem('vertice_measurement_consent_v2','none'));
  await page.goto(origin + '/raio-x-vendas/');
  await page.locator('#ticket').fill('1800');
  await expect(page.locator('#potential-mobile')).toHaveText(await page.locator('#potential').innerText());
  await expect(page.locator('.mobile-result')).toBeInViewport();
  await page.getByRole('link',{name:'Ver resultado',exact:true}).click();
  await expect(page.locator('#resultTitle')).toBeInViewport();
});

test('CRM retries a partial prospect import and preserves edited pipeline state', async ({page}) => {
  test.skip(!origin.includes('127.0.0.1'), 'Uses a synthetic local import');
  const rows = new Map();
  let stopOnce = true;
  await page.route('https://api.verticelabs.me/v1/**', async route => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    if (path.endsWith('/account')) return route.fulfill({json: {}});
    if (req.method() === 'POST') {
      const {rowId, data} = req.postDataJSON();
      if (rows.has(rowId)) return route.fulfill({status: 409, json: {}});
      if (stopOnce && rows.size === 1) {
        stopOnce = false;
        return route.fulfill({status: 503, json: {}});
      }
      rows.set(rowId, {$id: rowId, ...data});
      return route.fulfill({status: 201, json: rows.get(rowId)});
    }
    if (path.endsWith('/rows')) return route.fulfill({json: {rows: [...rows.values()]}});
    return route.fulfill({json: rows.get(path.split('/').at(-1))});
  });
  const facts = [{text:'Fixture observation', url:'https://example.invalid/a', date:'2026-12-04'}];
  const records = ['A','B'].map(id => ({
    lead: {id, name:'Fixture '+id, confirmed:false, evidence:facts, hypotheses:[{text:'Fixture draft',provider:'Prospector'}]},
    state: {nextAction:'Verify source'}
  }));
  const file = {name:'intake.json', mimeType:'application/json', buffer:Buffer.from(JSON.stringify(records))};
  await page.goto(origin + '/crm/');
  await expect(page.locator('#workspace')).toBeVisible();
  await page.locator('#import').setInputFiles(file);
  await expect(page.locator('#status')).toContainText('1 pendentes');
  const saved = [...rows.values()][0];
  saved.state = JSON.stringify({stage:'Proposta',nextAction:'Keep operator edit'});
  await page.locator('#import').setInputFiles(file);
  await expect(page.locator('#status')).toHaveText('1 novos · 1 existentes preservados');
  await page.getByRole('button',{name:'Fixture A'}).click();
  await expect(page.locator('#pipeline [name=nextAction]')).toHaveValue('Keep operator edit');
  await expect(page.locator('#evidence a')).toHaveAttribute('href',facts[0].url);
  await expect(page.locator('#lead-details')).toContainText('Contato a verificar');
  await expect(page.locator('#hypotheses')).toContainText('Fixture draft');
  records[0].lead.confirmed = 'false';
  await page.locator('#import').setInputFiles({...file,buffer:Buffer.from(JSON.stringify(records))});
  await expect(page.locator('#status')).toContainText('Registro inválido');
  expect(rows.size).toBe(2);
});

for (const width of [375, 1440]) {
  test('Search the assembled bilingual website at ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: 840 });
    await page.addInitScript(() => localStorage.setItem('vertice_measurement_consent_v2', 'none'));
    const pages = [
      ['/', 'shipping estimate', '/en/observatory/frete-search-console/'],
      ['/en/observatory/frete-search-console/', 'comparar fotos', '/n1/visao/fotos/'],
      ['/n1/visao/fotos/', 'qual prazo frete', '/observatorio/frete-search-console/'],
    ];
    for (const [from, query, to] of pages) {
      await page.goto(origin + from);
      await page.locator('[data-menu-open]').click();
      await page.locator('button.vl-key').click();
      const search = page.getByRole('dialog').getByRole('combobox');
      await search.fill(query);
      const result = page.getByRole('option', {selected: true});
      await expect(result).toHaveCount(1);
      await search.press('Enter');
      await expect(page).toHaveURL(origin + to);
    }
  });
}

test('new circuit bench computes Kirchhoff quantities and digital truth tables on mobile', async ({page})=>{
  await page.setViewportSize({width:375,height:844});
  await page.goto(origin+'/estudos/mecatronica/circuitos/');
  await expect(page.locator('#eq')).not.toHaveText('—');
  await page.locator('#topology').selectOption('series');
  await expect(page.locator('#eq')).toHaveText('10.500 Ω');
  await page.locator('#gate').selectOption('XOR');
  await expect(page.locator('#signal-out')).toHaveText('Y = 0');
  await page.locator('#b').selectOption('0');
  await expect(page.locator('#signal-out')).toHaveText('Y = 1');
  await expect(page.locator('#truth tr')).toHaveCount(4);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test('market charts render real local history and support keyboard inspection', async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  for(const [path,selector,readout] of [['/duelo-bot/','#curvas','#leitura'],['/perps/','#chart','#chart-description']]){
    await page.goto(origin+path);
    const chart=page.locator(selector);
    await expect(chart).toHaveAttribute('data-chart-ready','true',{timeout:30000});
    await expect(chart.locator('.uplot canvas')).toBeVisible();
    const last=await page.locator(readout).textContent();
    await chart.press('Home');
    await expect(page.locator(readout)).not.toHaveText(last);
    await chart.press('End');
    await expect(page.locator(readout)).toHaveText(last);
  }
});

test('Inspection sheet changes the drawing for inventory, maintenance and catalog results', async ({ page }) => {
  const scenarios = [
    { route:'/', width:1440, scheme:'light', inventory:'Run stock check', inventoryStatus:'2 of 3 flagged', inventoryLabels:['AT-01 / A1 · MATCHED','AT-02 / A2 → B2 · MOVED','AT-03 / B1 · ABSENT'], maintenance:'Maintenance', queueRun:'Queue the 30-day window', queue:'3 items queued', catalog:'Catalog audit', catalogRun:'Run catalog audit', catalogStatus:'2 of 3 SKUs flagged', repair:'Apply sample correction', corrected:'0 of 3 flagged' },
    { route:'/pt/', width:360, scheme:'dark', inventory:'Conferir estoque', inventoryStatus:'2 de 3 com divergências', inventoryLabels:['AT-01 / A1 · CONFERIDO','AT-02 / A2 → B2 · DIVERGENTE','AT-03 / B1 · AUSENTE'], maintenance:'Manutenção', queueRun:'Enfileirar janela de 30 dias', queue:'3 itens na fila', catalog:'Auditoria de catálogo', catalogRun:'Auditar catálogo', catalogStatus:'2 de 3 SKUs com falhas', repair:'Aplicar correção de exemplo', corrected:'0 de 3 com falhas' },
  ];
  await page.addInitScript(() => localStorage.setItem('vertice_measurement_consent_v2', 'none'));
  for (const t of scenarios) {
    await page.setViewportSize({width:t.width,height:900});
    await page.emulateMedia({ colorScheme:t.scheme, reducedMotion:'reduce' });
    const response=await page.goto(origin+t.route, {waitUntil:'domcontentloaded'});
    expect(response?.status()).toBe(200);
    const sheet=page.locator('inspection-sheet');
    await sheet.getByRole('button',{name:t.inventory}).focus();
    await page.keyboard.press('Enter');
    await expect(sheet.getByRole('status')).toHaveText(t.inventoryStatus);
    await expect(sheet.locator('[data-callout][data-state="flagged"]')).toHaveCount(2);
    await expect(sheet.locator('[data-record-id="AT-01"]')).toHaveAttribute('data-state','clean');
    await expect(sheet.locator('[data-record-id="AT-01"] .mark-check')).toHaveAttribute('stroke-opacity','1');
    await expect(sheet.locator('[data-record-id="AT-01"] .mark-cross')).toHaveAttribute('stroke-opacity','0');
    await expect(sheet.locator('[data-record-id="AT-02"]')).toHaveAttribute('data-state','flagged');
    await expect(sheet.locator('[data-record-id="AT-02"] .mark-cross')).toHaveAttribute('stroke-opacity','1');
    await expect(sheet.locator('[data-record-id="AT-03"]')).toHaveAttribute('data-state','flagged');
    await expect(sheet.locator('[data-record-id="AT-03"] .mark-cross')).toHaveAttribute('stroke-opacity','1');
    await expect(sheet.locator('[data-svg-label]')).toHaveText(t.inventoryLabels);
    await expect(sheet.locator('[data-results] li')).toHaveCount(3);
    await expect(sheet.locator('[data-results] li strong')).toHaveText(['AT-01','AT-02','AT-03']);

    await sheet.getByRole('button',{name:t.maintenance}).click();
    await sheet.locator('[data-window]').selectOption('30');
    await sheet.getByRole('button',{name:t.queueRun}).click();
    await expect(sheet.getByRole('status')).toHaveText(t.queue);
    await expect(sheet.locator('[data-tick].is-filled')).toHaveCount(3);
    await expect(sheet.locator('[data-results] li')).toHaveCount(3);

    await sheet.getByRole('button',{name:t.catalog}).click();
    await sheet.getByRole('button',{name:t.catalogRun}).click();
    await expect(sheet.getByRole('status')).toHaveText(t.catalogStatus);
    await expect(sheet.locator('[data-callout][data-state="flagged"]')).toHaveCount(2);
    await sheet.getByRole('button',{name:t.repair}).press('Enter');
    await expect(sheet.getByRole('status')).toContainText(t.corrected);
    await expect(sheet.locator('[data-callout][data-state="clean"]')).toHaveCount(3);
    await expect(sheet.locator('[data-results] li[data-result="clean"]')).toHaveCount(3);
    for (const mark of await sheet.locator('[data-callout][data-state="clean"] .mark-cross').all()) {
      await expect(mark).toHaveAttribute('stroke-opacity','0');
    }
    for (const mark of await sheet.locator('[data-callout][data-state="clean"] .mark-check').all()) {
      await expect(mark).toHaveAttribute('stroke-opacity','1');
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(t.width);
  }
});

test('The catalog audit remains reachable and corrects its sample records', async ({page}) => {
  await page.addInitScript(() => localStorage.setItem('vertice_measurement_consent_v2', 'none'));
  for(const t of [
    {home:'/',dest:'/agentic-commerce/',scan:'Run audit',fix:'Apply sample fixes',reset:'Reset',two:'2/3 records flagged',zero:'0/3 records flagged'},
    {home:'/pt/',dest:'/pt/agentic-commerce/',scan:'Rodar auditoria',fix:'Aplicar correções de exemplo',reset:'Reiniciar',two:'2/3 registros com falhas',zero:'0/3 registros com falhas'},
  ]) {
    await page.setViewportSize({width:360,height:830});
    await page.goto(origin+t.home,{waitUntil:'domcontentloaded'});
    await page.locator(`.workshop-row a[href="${t.dest}#catalog-audit"]`).click();
    expect(new URL(page.url()).pathname).toBe(t.dest);
    expect(new URL(page.url()).hash).toBe('#catalog-audit');
    const audit=page.locator('catalog-audit');
    await audit.getByRole('button',{name:t.scan}).click();
    await expect(audit.getByRole('status')).toHaveText(t.two);
    await expect(audit.locator('[data-state=issue]')).toHaveCount(2);
    await audit.getByRole('button',{name:t.fix}).press('Enter');
    await expect(audit.getByRole('status')).toHaveText(t.zero);
    await expect(audit.locator('[data-state=good]')).toHaveCount(3);
    await audit.getByRole('button',{name:t.reset,exact:true}).click();
    await expect(audit.locator('[data-state=pending]')).toHaveCount(3);
  }
});


const studioMobileRoutes = ['/studio/','/studio/casos/001/','/studio/casos/002/','/studio/casos/003/','/studio/casos/004/','/studio/casos/005/','/studio/casos/006/','/studio/apps/001/','/studio/apps/002/','/studio/apps/003/','/studio/apps/004/','/studio/apps/005/','/studio/apps/006/','/studio/apps/007/','/studio/casos/007/','/studio/apps/791/','/studio/casos/791/','/studio/apps/1581/','/studio/casos/1581/','/studio/apps/008/','/studio/casos/008/','/studio/apps/792/','/studio/casos/792/','/studio/apps/1580/','/studio/casos/1580/','/studio/apps/009/','/studio/casos/009/','/studio/apps/793/','/studio/casos/793/','/studio/apps/1579/','/studio/casos/1579/','/studio/apps/010/','/studio/casos/010/','/studio/apps/794/','/studio/casos/794/','/studio/apps/1578/','/studio/casos/1578/','/studio/apps/011/','/studio/casos/011/','/studio/apps/795/','/studio/casos/795/','/studio/apps/1577/','/studio/casos/1577/','/studio/apps/012/','/studio/casos/012/','/studio/apps/796/','/studio/casos/796/','/studio/apps/1576/','/studio/casos/1576/','/studio/apps/013/','/studio/casos/013/','/studio/apps/797/','/studio/casos/797/','/studio/apps/1575/','/studio/casos/1575/','/studio/apps/014/','/studio/casos/014/','/studio/apps/798/','/studio/casos/798/','/studio/apps/1574/','/studio/casos/1574/','/studio/apps/015/','/studio/casos/015/','/studio/apps/799/','/studio/casos/799/','/studio/apps/1573/','/studio/casos/1573/','/studio/apps/016/','/studio/casos/016/','/studio/apps/800/','/studio/casos/800/','/studio/apps/1572/','/studio/casos/1572/','/studio/apps/017/','/studio/casos/017/','/studio/apps/801/','/studio/casos/801/','/studio/apps/1571/','/studio/casos/1571/','/studio/apps/018/','/studio/casos/018/','/studio/apps/802/','/studio/casos/802/','/studio/apps/1570/','/studio/casos/1570/','/studio/apps/019/','/studio/casos/019/','/studio/apps/803/','/studio/casos/803/','/studio/apps/1569/','/studio/casos/1569/','/studio/apps/020/','/studio/casos/020/','/studio/apps/804/','/studio/casos/804/','/studio/apps/1568/','/studio/casos/1568/','/studio/apps/021/','/studio/casos/021/','/studio/apps/805/','/studio/casos/805/','/studio/apps/1567/','/studio/casos/1567/','/studio/apps/022/','/studio/casos/022/','/studio/apps/806/','/studio/casos/806/','/studio/apps/1566/','/studio/casos/1566/','/studio/apps/023/','/studio/casos/023/','/studio/apps/807/','/studio/casos/807/','/studio/apps/1565/','/studio/casos/1565/','/studio/apps/024/','/studio/casos/024/','/studio/apps/808/','/studio/casos/808/','/studio/apps/1564/','/studio/casos/1564/','/studio/apps/025/','/studio/casos/025/','/studio/apps/809/','/studio/casos/809/','/studio/apps/1563/','/studio/casos/1563/','/studio/apps/026/','/studio/casos/026/','/studio/apps/810/','/studio/casos/810/','/studio/apps/1562/','/studio/casos/1562/','/studio/apps/027/','/studio/casos/027/','/studio/apps/811/','/studio/casos/811/','/studio/apps/1561/','/studio/casos/1561/','/studio/apps/028/','/studio/casos/028/','/studio/apps/812/','/studio/casos/812/','/studio/apps/1560/','/studio/casos/1560/','/studio/apps/029/','/studio/casos/029/','/studio/apps/813/','/studio/casos/813/','/studio/apps/1559/','/studio/casos/1559/','/studio/apps/030/','/studio/casos/030/','/studio/apps/814/','/studio/casos/814/','/studio/apps/1558/','/studio/casos/1558/','/studio/apps/031/','/studio/casos/031/','/studio/apps/815/','/studio/casos/815/','/studio/apps/1557/','/studio/casos/1557/','/studio/apps/032/','/studio/casos/032/','/studio/apps/816/','/studio/casos/816/','/studio/apps/1556/','/studio/casos/1556/','/studio/apps/033/','/studio/casos/033/','/studio/apps/817/','/studio/casos/817/','/studio/apps/1555/','/studio/casos/1555/','/studio/apps/034/','/studio/casos/034/','/studio/apps/818/','/studio/casos/818/','/studio/apps/1554/','/studio/casos/1554/','/studio/apps/035/','/studio/casos/035/','/studio/apps/819/','/studio/casos/819/','/studio/apps/1553/','/studio/casos/1553/','/studio/apps/036/','/studio/casos/036/','/studio/apps/820/','/studio/casos/820/','/studio/apps/1552/','/studio/casos/1552/','/studio/apps/037/','/studio/casos/037/','/studio/apps/821/','/studio/casos/821/','/studio/apps/1551/','/studio/casos/1551/','/studio/apps/038/','/studio/casos/038/','/studio/apps/822/','/studio/casos/822/','/studio/apps/1550/','/studio/casos/1550/','/studio/apps/039/','/studio/casos/039/','/studio/apps/823/','/studio/casos/823/','/studio/apps/1549/','/studio/casos/1549/','/studio/apps/040/','/studio/casos/040/','/studio/apps/824/','/studio/casos/824/','/studio/apps/1548/','/studio/casos/1548/','/studio/apps/041/','/studio/casos/041/','/studio/apps/825/','/studio/casos/825/','/studio/apps/1547/','/studio/casos/1547/','/studio/apps/042/','/studio/casos/042/','/studio/apps/826/','/studio/casos/826/','/studio/apps/1546/','/studio/casos/1546/','/studio/apps/043/','/studio/casos/043/','/studio/apps/827/','/studio/casos/827/','/studio/apps/1545/','/studio/casos/1545/','/studio/apps/044/','/studio/casos/044/','/studio/apps/828/','/studio/casos/828/','/studio/apps/1544/','/studio/casos/1544/','/studio/apps/045/','/studio/casos/045/','/studio/apps/829/','/studio/casos/829/','/studio/apps/1543/','/studio/casos/1543/','/studio/apps/046/','/studio/casos/046/','/studio/apps/830/','/studio/casos/830/','/studio/apps/1542/','/studio/casos/1542/','/studio/apps/047/','/studio/casos/047/','/studio/apps/831/','/studio/casos/831/','/studio/apps/1541/','/studio/casos/1541/','/studio/apps/048/','/studio/casos/048/','/studio/apps/832/','/studio/casos/832/','/studio/apps/1540/','/studio/casos/1540/','/studio/apps/049/','/studio/casos/049/','/studio/apps/833/','/studio/casos/833/','/studio/apps/1539/','/studio/casos/1539/','/studio/apps/050/','/studio/casos/050/','/studio/apps/834/','/studio/casos/834/','/studio/apps/1538/','/studio/casos/1538/','/studio/apps/051/','/studio/casos/051/','/studio/apps/835/','/studio/casos/835/','/studio/apps/1537/','/studio/casos/1537/','/studio/apps/052/','/studio/casos/052/','/studio/apps/836/','/studio/casos/836/','/studio/apps/1536/','/studio/casos/1536/','/studio/apps/053/','/studio/casos/053/','/studio/apps/837/','/studio/casos/837/','/studio/apps/1535/','/studio/casos/1535/','/studio/apps/054/','/studio/casos/054/','/studio/apps/838/','/studio/casos/838/','/studio/apps/1534/','/studio/casos/1534/','/studio/apps/055/','/studio/casos/055/','/studio/apps/839/','/studio/casos/839/','/studio/apps/1533/','/studio/casos/1533/','/studio/apps/056/','/studio/casos/056/','/studio/apps/840/','/studio/casos/840/','/studio/apps/1532/','/studio/casos/1532/','/studio/apps/057/','/studio/casos/057/','/studio/apps/841/','/studio/casos/841/','/studio/apps/1531/','/studio/casos/1531/','/studio/apps/058/','/studio/casos/058/','/studio/apps/842/','/studio/casos/842/','/studio/apps/1530/','/studio/casos/1530/','/studio/apps/059/','/studio/casos/059/','/studio/apps/843/','/studio/casos/843/','/studio/apps/1529/','/studio/casos/1529/','/studio/apps/060/','/studio/casos/060/','/studio/apps/844/','/studio/casos/844/','/studio/apps/1528/','/studio/casos/1528/','/studio/apps/061/','/studio/casos/061/','/studio/apps/845/','/studio/casos/845/','/studio/apps/1527/','/studio/casos/1527/','/studio/apps/062/','/studio/casos/062/','/studio/apps/846/','/studio/casos/846/','/studio/apps/1526/','/studio/casos/1526/','/studio/apps/063/','/studio/casos/063/','/studio/apps/847/','/studio/casos/847/','/studio/apps/1525/','/studio/casos/1525/','/studio/apps/064/','/studio/casos/064/','/studio/apps/848/','/studio/casos/848/','/studio/apps/1524/','/studio/casos/1524/','/studio/apps/065/','/studio/casos/065/','/studio/apps/849/','/studio/casos/849/','/studio/apps/1523/','/studio/casos/1523/','/studio/apps/066/','/studio/casos/066/','/studio/apps/850/','/studio/casos/850/','/studio/apps/1522/','/studio/casos/1522/','/studio/apps/067/','/studio/casos/067/','/studio/apps/851/','/studio/casos/851/','/studio/apps/1521/','/studio/casos/1521/','/studio/apps/068/','/studio/casos/068/','/studio/apps/852/','/studio/casos/852/','/studio/apps/1520/','/studio/casos/1520/','/studio/apps/069/','/studio/casos/069/','/studio/apps/853/','/studio/casos/853/','/studio/apps/1519/','/studio/casos/1519/','/studio/apps/070/','/studio/casos/070/','/studio/apps/854/','/studio/casos/854/','/studio/apps/1518/','/studio/casos/1518/','/studio/apps/071/','/studio/casos/071/','/studio/apps/855/','/studio/casos/855/','/studio/apps/1517/','/studio/casos/1517/','/studio/apps/072/','/studio/casos/072/','/studio/apps/856/','/studio/casos/856/','/studio/apps/1516/','/studio/casos/1516/','/studio/apps/073/','/studio/casos/073/','/studio/apps/857/','/studio/casos/857/','/studio/apps/1515/','/studio/casos/1515/','/studio/apps/074/','/studio/casos/074/','/studio/apps/858/','/studio/casos/858/','/studio/apps/1514/','/studio/casos/1514/','/studio/apps/075/','/studio/casos/075/','/studio/apps/859/','/studio/casos/859/','/studio/apps/1513/','/studio/casos/1513/','/studio/apps/076/','/studio/casos/076/','/studio/apps/860/','/studio/casos/860/','/studio/apps/1512/','/studio/casos/1512/','/studio/apps/077/','/studio/casos/077/','/studio/apps/861/','/studio/casos/861/','/studio/apps/1511/','/studio/casos/1511/','/studio/apps/078/','/studio/casos/078/','/studio/apps/862/','/studio/casos/862/','/studio/apps/1510/','/studio/casos/1510/','/studio/apps/079/','/studio/casos/079/','/studio/apps/863/','/studio/casos/863/','/studio/apps/1509/','/studio/casos/1509/','/studio/apps/080/','/studio/casos/080/','/studio/apps/864/','/studio/casos/864/','/studio/apps/1508/','/studio/casos/1508/','/studio/apps/081/','/studio/casos/081/','/studio/apps/865/','/studio/casos/865/','/studio/apps/1507/','/studio/casos/1507/','/studio/apps/082/','/studio/casos/082/','/studio/apps/866/','/studio/casos/866/','/studio/apps/1506/','/studio/casos/1506/','/studio/apps/083/','/studio/casos/083/','/studio/apps/867/','/studio/casos/867/','/studio/apps/1505/','/studio/casos/1505/','/studio/apps/084/','/studio/casos/084/','/studio/apps/868/','/studio/casos/868/','/studio/apps/1504/','/studio/casos/1504/','/studio/apps/085/','/studio/casos/085/','/studio/apps/869/','/studio/casos/869/','/studio/apps/1503/','/studio/casos/1503/','/studio/apps/086/','/studio/casos/086/','/studio/apps/870/','/studio/casos/870/','/studio/apps/1502/','/studio/casos/1502/','/studio/apps/087/','/studio/casos/087/','/studio/apps/871/','/studio/casos/871/','/studio/apps/1501/','/studio/casos/1501/','/studio/apps/088/','/studio/casos/088/','/studio/apps/872/','/studio/casos/872/','/studio/apps/1500/','/studio/casos/1500/','/studio/apps/089/','/studio/casos/089/','/studio/apps/873/','/studio/casos/873/','/studio/apps/1499/','/studio/casos/1499/','/studio/apps/090/','/studio/casos/090/','/studio/apps/874/','/studio/casos/874/','/studio/apps/1498/','/studio/casos/1498/','/studio/apps/091/','/studio/casos/091/','/studio/apps/875/','/studio/casos/875/','/studio/apps/1497/','/studio/casos/1497/','/studio/apps/092/','/studio/casos/092/','/studio/apps/876/','/studio/casos/876/','/studio/apps/1496/','/studio/casos/1496/','/studio/apps/093/','/studio/casos/093/','/studio/apps/877/','/studio/casos/877/','/studio/apps/1495/','/studio/casos/1495/','/studio/apps/094/','/studio/casos/094/','/studio/apps/878/','/studio/casos/878/','/studio/apps/1494/','/studio/casos/1494/','/studio/apps/095/','/studio/casos/095/','/studio/apps/1493/','/studio/casos/1493/','/studio/apps/096/','/studio/casos/096/','/studio/apps/880/','/studio/casos/880/','/studio/apps/1492/','/studio/casos/1492/','/studio/apps/097/','/studio/casos/097/','/studio/apps/881/','/studio/casos/881/','/studio/apps/1491/','/studio/casos/1491/','/studio/apps/098/','/studio/casos/098/','/studio/apps/882/','/studio/casos/882/','/studio/apps/1490/','/studio/casos/1490/','/studio/apps/099/','/studio/casos/099/','/studio/apps/883/','/studio/casos/883/','/studio/apps/1489/','/studio/casos/1489/','/studio/apps/100/','/studio/casos/100/','/studio/apps/884/','/studio/casos/884/','/studio/apps/1488/','/studio/casos/1488/','/studio/apps/101/','/studio/casos/101/','/studio/apps/885/','/studio/casos/885/','/studio/apps/1487/','/studio/casos/1487/','/studio/apps/102/','/studio/casos/102/','/studio/apps/886/','/studio/casos/886/','/studio/apps/1486/','/studio/casos/1486/','/studio/apps/103/','/studio/casos/103/','/studio/apps/887/','/studio/casos/887/','/studio/apps/1485/','/studio/casos/1485/','/studio/apps/104/','/studio/casos/104/','/studio/apps/888/','/studio/casos/888/','/studio/apps/1484/','/studio/casos/1484/','/studio/apps/105/','/studio/casos/105/','/studio/apps/889/','/studio/casos/889/','/studio/apps/1483/','/studio/casos/1483/','/studio/apps/106/','/studio/casos/106/','/studio/apps/890/','/studio/casos/890/','/studio/apps/1482/','/studio/casos/1482/','/studio/apps/107/','/studio/casos/107/','/studio/apps/891/','/studio/casos/891/','/studio/apps/1481/','/studio/casos/1481/','/studio/apps/108/','/studio/casos/108/','/studio/apps/892/','/studio/casos/892/','/studio/apps/1480/','/studio/casos/1480/','/studio/apps/109/','/studio/casos/109/','/studio/apps/893/','/studio/casos/893/','/studio/apps/1479/','/studio/casos/1479/','/studio/apps/110/','/studio/casos/110/','/studio/apps/894/','/studio/casos/894/','/studio/apps/1478/','/studio/casos/1478/','/studio/apps/111/','/studio/casos/111/','/studio/apps/895/','/studio/casos/895/','/studio/apps/1477/','/studio/casos/1477/','/studio/apps/112/','/studio/casos/112/','/studio/apps/896/','/studio/casos/896/','/studio/apps/1476/','/studio/casos/1476/','/studio/apps/114/','/studio/casos/114/','/studio/apps/897/','/studio/casos/897/','/studio/apps/1475/','/studio/casos/1475/','/studio/apps/115/','/studio/casos/115/','/studio/apps/898/','/studio/casos/898/','/studio/apps/1474/','/studio/casos/1474/','/studio/apps/116/','/studio/casos/116/','/studio/apps/899/','/studio/casos/899/','/studio/apps/1473/','/studio/casos/1473/','/studio/apps/113/','/studio/apps/128/','/studio/apps/691/','/studio/apps/737/','/studio/apps/879/','/studio/casos/113/','/studio/casos/128/','/studio/casos/691/','/studio/casos/737/','/studio/casos/879/','/studio/apps/117/','/studio/casos/117/','/studio/apps/900/','/studio/casos/900/','/studio/apps/1472/','/studio/casos/1472/','/studio/apps/118/','/studio/casos/118/','/studio/apps/901/','/studio/casos/901/','/studio/apps/1471/','/studio/casos/1471/','/studio/apps/119/','/studio/casos/119/','/studio/apps/902/','/studio/casos/902/','/studio/apps/1470/','/studio/casos/1470/','/studio/apps/120/','/studio/casos/120/','/studio/apps/903/','/studio/casos/903/','/studio/apps/1469/','/studio/casos/1469/','/studio/apps/121/','/studio/casos/121/','/studio/apps/904/','/studio/casos/904/','/studio/apps/1468/','/studio/casos/1468/','/studio/apps/122/','/studio/casos/122/','/studio/apps/905/','/studio/casos/905/','/studio/apps/1467/','/studio/casos/1467/','/studio/apps/123/','/studio/casos/123/','/studio/apps/906/','/studio/casos/906/','/studio/apps/1466/','/studio/casos/1466/','/studio/apps/124/','/studio/casos/124/','/studio/apps/907/','/studio/casos/907/','/studio/apps/1465/','/studio/casos/1465/','/studio/apps/125/','/studio/casos/125/','/studio/apps/908/','/studio/casos/908/','/studio/apps/1464/','/studio/casos/1464/','/studio/apps/126/','/studio/casos/126/','/studio/apps/909/','/studio/casos/909/','/studio/apps/1463/','/studio/casos/1463/','/studio/apps/127/','/studio/casos/127/','/studio/apps/910/','/studio/casos/910/','/studio/apps/1462/','/studio/casos/1462/','/studio/apps/129/','/studio/casos/129/','/studio/apps/911/','/studio/casos/911/','/studio/apps/1461/','/studio/casos/1461/','/studio/apps/130/','/studio/casos/130/','/studio/apps/912/','/studio/casos/912/','/studio/apps/1460/','/studio/casos/1460/','/studio/apps/131/','/studio/casos/131/','/studio/apps/913/','/studio/casos/913/','/studio/apps/1459/','/studio/casos/1459/','/studio/apps/132/','/studio/casos/132/','/studio/apps/914/','/studio/casos/914/','/studio/apps/1458/','/studio/casos/1458/','/studio/apps/133/','/studio/casos/133/','/studio/apps/915/','/studio/casos/915/','/studio/apps/1457/','/studio/casos/1457/','/studio/apps/134/','/studio/casos/134/','/studio/apps/916/','/studio/casos/916/','/studio/apps/1456/','/studio/casos/1456/','/studio/apps/135/','/studio/casos/135/','/studio/apps/917/','/studio/casos/917/','/studio/apps/1455/','/studio/casos/1455/','/studio/apps/136/','/studio/casos/136/','/studio/apps/918/','/studio/casos/918/','/studio/apps/1454/','/studio/casos/1454/','/studio/apps/137/','/studio/casos/137/','/studio/apps/919/','/studio/casos/919/','/studio/apps/1453/','/studio/casos/1453/','/studio/apps/138/','/studio/casos/138/','/studio/apps/920/','/studio/casos/920/','/studio/apps/1452/','/studio/casos/1452/','/studio/apps/139/','/studio/casos/139/','/studio/apps/921/','/studio/casos/921/','/studio/apps/1451/','/studio/casos/1451/','/studio/apps/140/','/studio/casos/140/','/studio/apps/922/','/studio/casos/922/','/studio/apps/1450/','/studio/casos/1450/','/studio/apps/141/','/studio/casos/141/','/studio/apps/923/','/studio/casos/923/','/studio/apps/1449/','/studio/casos/1449/','/studio/apps/142/','/studio/casos/142/','/studio/apps/924/','/studio/casos/924/','/studio/apps/1448/','/studio/casos/1448/','/studio/apps/143/','/studio/casos/143/','/studio/apps/925/','/studio/casos/925/','/studio/apps/1447/','/studio/casos/1447/','/studio/apps/144/','/studio/casos/144/','/studio/apps/926/','/studio/casos/926/','/studio/apps/1446/','/studio/casos/1446/','/studio/apps/145/','/studio/casos/145/','/studio/apps/927/','/studio/casos/927/','/studio/apps/1445/','/studio/casos/1445/','/studio/apps/146/','/studio/casos/146/','/studio/apps/928/','/studio/casos/928/','/studio/apps/1444/','/studio/casos/1444/','/studio/apps/147/','/studio/casos/147/','/studio/apps/929/','/studio/casos/929/','/studio/apps/1443/','/studio/casos/1443/','/studio/apps/148/','/studio/casos/148/','/studio/apps/930/','/studio/casos/930/','/studio/apps/1442/','/studio/casos/1442/','/studio/apps/149/','/studio/casos/149/','/studio/apps/931/','/studio/casos/931/','/studio/apps/1441/','/studio/casos/1441/','/studio/apps/150/','/studio/casos/150/','/studio/apps/932/','/studio/casos/932/','/studio/apps/1440/','/studio/casos/1440/','/studio/apps/151/','/studio/casos/151/','/studio/apps/933/','/studio/casos/933/','/studio/apps/1439/','/studio/casos/1439/','/studio/apps/152/','/studio/casos/152/','/studio/apps/934/','/studio/casos/934/','/studio/apps/1438/','/studio/casos/1438/','/studio/apps/153/','/studio/casos/153/','/studio/apps/935/','/studio/casos/935/','/studio/apps/1437/','/studio/casos/1437/','/studio/apps/154/','/studio/casos/154/','/studio/apps/936/','/studio/casos/936/','/studio/apps/1436/','/studio/casos/1436/','/studio/apps/155/','/studio/casos/155/','/studio/apps/937/','/studio/casos/937/','/studio/apps/1435/','/studio/casos/1435/','/studio/apps/156/','/studio/casos/156/','/studio/apps/938/','/studio/casos/938/','/studio/apps/1434/','/studio/casos/1434/','/studio/apps/157/','/studio/casos/157/','/studio/apps/939/','/studio/casos/939/','/studio/apps/1433/','/studio/casos/1433/','/studio/apps/158/','/studio/casos/158/','/studio/apps/940/','/studio/casos/940/','/studio/apps/1432/','/studio/casos/1432/','/studio/apps/159/','/studio/casos/159/','/studio/apps/941/','/studio/casos/941/','/studio/apps/1431/','/studio/casos/1431/','/studio/apps/160/','/studio/casos/160/','/studio/apps/942/','/studio/casos/942/','/studio/apps/1430/','/studio/casos/1430/','/studio/apps/161/','/studio/casos/161/','/studio/apps/943/','/studio/casos/943/','/studio/apps/1429/','/studio/casos/1429/','/studio/apps/162/','/studio/casos/162/','/studio/apps/944/','/studio/casos/944/','/studio/apps/1428/','/studio/casos/1428/','/studio/apps/163/','/studio/casos/163/','/studio/apps/945/','/studio/casos/945/','/studio/apps/1427/','/studio/casos/1427/','/studio/apps/164/','/studio/casos/164/','/studio/apps/946/','/studio/casos/946/','/studio/apps/1426/','/studio/casos/1426/','/studio/apps/165/','/studio/casos/165/','/studio/apps/947/','/studio/casos/947/','/studio/apps/1425/','/studio/casos/1425/','/studio/apps/166/','/studio/casos/166/','/studio/apps/948/','/studio/casos/948/','/studio/apps/1424/','/studio/casos/1424/','/studio/apps/167/','/studio/casos/167/','/studio/apps/949/','/studio/casos/949/','/studio/apps/1423/','/studio/casos/1423/','/studio/apps/168/','/studio/casos/168/','/studio/apps/950/','/studio/casos/950/','/studio/apps/1422/','/studio/casos/1422/','/studio/apps/169/','/studio/casos/169/','/studio/apps/951/','/studio/casos/951/','/studio/apps/1421/','/studio/casos/1421/','/studio/apps/170/','/studio/casos/170/','/studio/apps/952/','/studio/casos/952/','/studio/apps/1420/','/studio/casos/1420/','/studio/apps/171/','/studio/casos/171/','/studio/apps/953/','/studio/casos/953/','/studio/apps/1419/','/studio/casos/1419/','/studio/apps/172/','/studio/casos/172/','/studio/apps/954/','/studio/casos/954/','/studio/apps/1418/','/studio/casos/1418/','/studio/apps/173/','/studio/casos/173/','/studio/apps/955/','/studio/casos/955/','/studio/apps/1417/','/studio/casos/1417/','/studio/apps/174/','/studio/casos/174/','/studio/apps/956/','/studio/casos/956/','/studio/apps/1416/','/studio/casos/1416/','/studio/apps/175/','/studio/casos/175/','/studio/apps/957/','/studio/casos/957/','/studio/apps/1415/','/studio/casos/1415/','/studio/apps/176/','/studio/casos/176/','/studio/apps/958/','/studio/casos/958/','/studio/apps/1414/','/studio/casos/1414/','/studio/apps/177/','/studio/casos/177/','/studio/apps/959/','/studio/casos/959/','/studio/apps/1413/','/studio/casos/1413/','/studio/apps/178/','/studio/casos/178/','/studio/apps/960/','/studio/casos/960/','/studio/apps/1412/','/studio/casos/1412/','/studio/apps/179/','/studio/casos/179/','/studio/apps/961/','/studio/casos/961/','/studio/apps/1411/','/studio/casos/1411/','/studio/apps/180/','/studio/casos/180/','/studio/apps/962/','/studio/casos/962/','/studio/apps/1410/','/studio/casos/1410/','/studio/apps/181/','/studio/casos/181/','/studio/apps/963/','/studio/casos/963/','/studio/apps/1409/','/studio/casos/1409/','/studio/apps/182/','/studio/casos/182/','/studio/apps/964/','/studio/casos/964/','/studio/apps/1408/','/studio/casos/1408/','/studio/apps/183/','/studio/casos/183/','/studio/apps/965/','/studio/casos/965/','/studio/apps/1407/','/studio/casos/1407/','/studio/apps/184/','/studio/casos/184/','/studio/apps/966/','/studio/casos/966/','/studio/apps/1406/','/studio/casos/1406/','/studio/apps/185/','/studio/casos/185/','/studio/apps/967/','/studio/casos/967/','/studio/apps/1405/','/studio/casos/1405/','/studio/apps/186/','/studio/casos/186/','/studio/apps/968/','/studio/casos/968/','/studio/apps/1404/','/studio/casos/1404/','/studio/apps/187/','/studio/casos/187/','/studio/apps/969/','/studio/casos/969/','/studio/apps/1403/','/studio/casos/1403/','/studio/apps/188/','/studio/casos/188/','/studio/apps/970/','/studio/casos/970/','/studio/apps/1402/','/studio/casos/1402/','/studio/apps/189/','/studio/casos/189/','/studio/apps/971/','/studio/casos/971/','/studio/apps/1401/','/studio/casos/1401/','/studio/apps/190/','/studio/casos/190/','/studio/apps/972/','/studio/casos/972/','/studio/apps/1400/','/studio/casos/1400/','/studio/apps/191/','/studio/casos/191/','/studio/apps/973/','/studio/casos/973/','/studio/apps/1399/','/studio/casos/1399/','/studio/apps/192/','/studio/casos/192/','/studio/apps/974/','/studio/casos/974/','/studio/apps/1398/','/studio/casos/1398/','/studio/apps/193/','/studio/casos/193/','/studio/apps/975/','/studio/casos/975/','/studio/apps/1397/','/studio/casos/1397/','/studio/apps/194/','/studio/casos/194/','/studio/apps/976/','/studio/casos/976/','/studio/apps/1396/','/studio/casos/1396/','/studio/apps/195/','/studio/casos/195/','/studio/apps/977/','/studio/casos/977/','/studio/apps/1395/','/studio/casos/1395/','/studio/apps/196/','/studio/casos/196/','/studio/apps/978/','/studio/casos/978/','/studio/apps/1394/','/studio/casos/1394/','/studio/apps/197/','/studio/casos/197/','/studio/apps/979/','/studio/casos/979/','/studio/apps/1393/','/studio/casos/1393/','/studio/apps/198/','/studio/casos/198/','/studio/apps/980/','/studio/casos/980/','/studio/apps/1392/','/studio/casos/1392/','/studio/apps/199/','/studio/casos/199/','/studio/apps/981/','/studio/casos/981/','/studio/apps/1391/','/studio/casos/1391/','/studio/apps/200/','/studio/casos/200/','/studio/apps/982/','/studio/casos/982/','/studio/apps/1390/','/studio/casos/1390/','/studio/apps/201/','/studio/casos/201/','/studio/apps/983/','/studio/casos/983/','/studio/apps/1389/','/studio/casos/1389/','/studio/apps/202/','/studio/casos/202/','/studio/apps/984/','/studio/casos/984/','/studio/apps/1388/','/studio/casos/1388/','/studio/apps/203/','/studio/casos/203/','/studio/apps/985/','/studio/casos/985/','/studio/apps/1387/','/studio/casos/1387/','/studio/apps/204/','/studio/casos/204/','/studio/apps/986/','/studio/casos/986/','/studio/apps/1386/','/studio/casos/1386/','/studio/apps/205/','/studio/casos/205/','/studio/apps/987/','/studio/casos/987/','/studio/apps/1385/','/studio/casos/1385/','/studio/apps/206/','/studio/casos/206/','/studio/apps/988/','/studio/casos/988/','/studio/apps/1384/','/studio/casos/1384/','/studio/apps/207/','/studio/casos/207/','/studio/apps/989/','/studio/casos/989/','/studio/apps/1383/','/studio/casos/1383/'];
for (let offset=0; offset<studioMobileRoutes.length; offset+=40) {
  test('Vértice Studio: mobile app routes '+(offset+1)+'–'+Math.min(offset+40,studioMobileRoutes.length), async ({page}) => {
    await page.setViewportSize({width:360,height:800});
    for (const route of studioMobileRoutes.slice(offset,offset+40)) {
    const errors=[];const listener=e=>errors.push(e.message);page.on('pageerror',listener);
    const response=await page.goto(origin+route,{waitUntil:'domcontentloaded'});
    expect(response?.status(),route).toBe(200);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth),route).toBeLessThanOrEqual(360);
    await expect(page.locator('h1')).toBeVisible();
    expect(errors,route).toEqual([]);page.off('pageerror',listener);
    }
  });
}
test('Vértice Studio: mobile tabs and short case', async ({page}) => {
  await page.setViewportSize({width:360,height:800});
  await page.goto(origin+'/studio/apps/002/');
  await page.getByRole('button',{name:'Registrar',exact:true}).click();
  await expect(page.locator('#record-form')).toBeVisible();
  await page.getByRole('button',{name:'Pareto',exact:true}).click();
  await expect(page.locator('#pareto')).toBeVisible();
  await page.goto(origin+'/studio/casos/002/');
  await expect(page.locator('details').first()).toBeVisible();
  await expect(page.getByRole('link',{name:'Abrir demonstração'})).toHaveAttribute('href','/studio/apps/002/');
});

test('Vértice Studio JTEKT and I9TMG interact on mobile', async ({page}) => {
  await page.setViewportSize({width:360,height:800});
  await page.goto(origin+'/studio/apps/005/');
  await expect(page.locator('#free')).toHaveText('5');
  await page.locator('#tab-move').click();
  await expect(page.locator('#pane-move')).toBeVisible();
  await page.goto(origin+'/studio/apps/006/');
  await expect(page.locator('#total-unmeasured')).toHaveText('100.000');
  await page.locator('#tab-reserve').click();
  await expect(page.locator('#pane-reserve')).toBeVisible();
  await page.locator('#tab-data').click();
  await expect(page.locator('#pane-data')).toBeVisible();
});

test('Vértice Studio: três frentes aceitas em app móvel', async ({page}) => {
  await page.setViewportSize({width:360,height:800});
  await page.goto(origin+'/studio/apps/007/');
  await expect(page.locator('#bundles')).toHaveText('2');
  await expect(page.locator('#remainder')).toHaveText('3');
  await page.locator('#tab-register').click();
  await page.locator('#reading-id').fill('SIM-QA007');
  await page.locator('#reading-state').selectOption('confirmed');
  await page.locator('#submit').click();
  await page.locator('#tab-overview').click();
  await expect(page.locator('#confirmed')).toHaveText('44');
  await page.goto(origin+'/studio/apps/791/');
  await expect(page.locator('#agreed')).toHaveText('2');
  await expect(page.locator('#incomplete')).toHaveText('1');
  await page.locator('#tolerance').fill('400');
  await page.locator('#saveTolerance').click();
  await expect(page.locator('#agreed')).toHaveText('3');
  await page.goto(origin+'/studio/apps/1581/');
  await expect(page.locator('#decision')).toHaveText('Dados incompletos');
  await page.locator('button[data-tab="registrar"]').click();
  await page.locator('#stock').fill('40000');
  await page.locator('#stockbutton').click();
  await page.locator('button[data-tab="visao"]').click();
  await expect(page.locator('#decision')).toHaveText('Estoque insuficiente');
});

test('Studio oficina: cenários, limites e exportação em tela estreita', async ({page})=>{
  await page.setViewportSize({width:320,height:760});
  await page.goto(origin+'/studio/oficina/');
  for(const [n,expected] of [[8,'40 h'],[792,'faltam 1'],[1580,'Benefício'],[9,'140'],[10,'fora'],[11,'Pendentes 3'],[793,'600'],[1579,'36'],[794,'20%'],[796,'12 caixas'],[797,'24 peças'],[798,'déficit 10'],[1577,'5.000']]){
    await page.selectOption('#picker',String(n));
    await expect(page.locator('#key')).toHaveText('ESTUDO '+n);
    await expect(page.locator('output')).toContainText(expected);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    if(n===8){
      const pending=page.waitForEvent('download');
      await page.click('#save');
      const download=await pending;
      expect(JSON.parse(readFileSync(await download.path(),'utf8')).estudo.order).toBe(8);
    }
    await page.locator('form input').first().fill(n===1580?'':'-1');
    if(n===1580)await expect(page.locator('output')).toContainText('Público');
    else await expect(page.locator('#save')).toBeDisabled();
  }
});

test('Oficina: estoque persistente, ordens e faixa de leitura',async({page})=>{
 await page.setViewportSize({width:320,height:760});
 await page.goto(origin+'/studio/oficina/');
 await page.getByRole('link',{name:'Abrir diário local'}).click();
 const save=async ref=>{await page.fill('#ref',ref);await page.click('#save')};
 await page.fill('#qty','4');await save('E1');
 await page.reload();await expect(page.locator('#summary')).toContainText('4 un.');
 await page.selectOption('#action','Saída');await page.fill('#qty','5');await save('S1');
 await expect(page.locator('#feedback')).toContainText('Saldo insuficiente');
 await page.fill('#code','CX-02');await expect(page.locator('#summary')).toContainText('0 un.');
 await page.selectOption('#mode','service');await page.fill('#job','Inspeção');await page.fill('#due','2025-01-01');await save('OS1');
 await expect(page.locator('#summary')).toContainText('1 abertas');
 await page.selectOption('#action','Concluir ordem');await save('OS1');
 await expect(page.locator('#summary')).toContainText('0 abertas');
 await page.selectOption('#mode','read');
 for(const [k,v] of Object.entries({low:'-5',high:'10',value:'9',margin:'2'}))await page.fill('#'+k,v);
 await save('T1');await expect(page.locator('#summary')).toContainText('Inconclusivo');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 const pending=page.waitForEvent('download');await page.click('#export');
 const data=JSON.parse(readFileSync(await (await pending).path(),'utf8'));
 expect(data.events.map(x=>x.ref)).toEqual(['T1']);
});

test('Diário: perdas, peça padrão, inspeção, reposição e parada',async({page})=>{
 await page.setViewportSize({width:320,height:760});
 await page.goto(origin+'/studio/oficina/diario/#loss');
 const save=async ref=>{await page.fill('#ref',ref);await page.click('#save')};
 const area=async m=>page.selectOption('#mode',m);
 const summary=page.locator('#summary');
 await page.fill('#mass','2.5');await save('A');await page.selectOption('#stage','Corte');await save('B');
 await expect(summary).toContainText('Perda total 5 kg');
 await expect(summary).toContainText('Extrusão');
 await area('piece');await page.fill('#color','R02');await page.fill('#width','40');await page.fill('#height','80');await save('P1');
 await page.selectOption('#stage','Corte');await page.fill('#color','R20');await save('P1');
 await expect(summary).toContainText('Divergência em cor');
 await area('inspect');await page.fill('#revision','V1');await page.selectOption('#defect','Trinca');
 await page.getByRole('button',{name:'C3',exact:true}).click();await save('Q1');
 await expect(summary).toContainText('C3 · Trinca');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 await area('flow');await page.fill('#place','B-02');await page.fill('#qty','8');await save('L1');
 await expect(summary).toContainText('B-02');
 await area('minimum');await page.fill('#threshold','5');await save('S1');await area('stock');
 await expect(summary).toContainText('repor');
 await area('stop');await page.fill('#cause','Desgaste');await page.fill('#job','Troca');await page.fill('#duration','60');await page.fill('#cost','20');await save('OS2');
 await expect(summary).toContainText('60 min · R$ 20');
});

test('Diário: 1000 conjuntos de limites por função sem gravação',async({page})=>{
  await page.goto(origin+'/studio/oficina/diario/');
  const failures=await page.evaluate(()=>{
    const failed=[];
    for(let i=0;i<1000;i++){
      const row={code:'TEST',ref:'TEST-'+i};
      const previous={...row,mode:'stock',action:'Entrada',qty:i};
      let rejected=false;
      try{evaluateEvent([previous],{...previous,action:'Saída',qty:i+1})}
      catch(e){rejected=e.message.includes('Saldo insuficiente')}
      if(!rejected)failed.push(['negative stock',i]);
      const standard={...row,mode:'piece',stage:'Especificação',color:'R01',width:i+1,height:i+100};
      const message=evaluateEvent([standard],{...standard,stage:'Corte',width:i+2});
      if(!message.includes('largura'))failed.push(['width',i]);
      if(standard.width!==1+i)failed.push(['mutation',i]);
      const reading={...row,mode:'read',value:i/10-50,low:-15,high:23,margin:2,unit:'mm'};
      const expected=(i<330||i>750)?'Fora':i>=370&&i<=710?'Dentro':'Inconclusivo';
      if(!evaluateEvent([],reading).startsWith(expected))failed.push(['bounds',i]);
      if(pending([{...row,action:'Abrir ordem'},{...row,action:'Concluir ordem'}]).length)failed.push(['pending',i]);
    }
    return failed;
  });
  expect(failures).toEqual([]);
});

test('Studio: complementos da Oficina, três apps com evidência', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/008/');
 await expect(page.locator('#results')).toContainText('50 min');
 await expect(page.locator('#results')).toContainText('40 min');
 await page.getByRole('button',{name:'Eventos',exact:true}).click();
 await page.locator('#eid').fill('SIM-QA008'); await page.locator('#start').fill('140'); await page.locator('#end').fill('150');
 await page.getByRole('button',{name:'Adicionar ocorrência'}).click();
 await page.getByRole('button',{name:'Visão',exact:true}).click();
 await expect(page.locator('#results')).toContainText('60 min');
 await page.goto(origin+'/studio/apps/792/');
 await expect(page.locator('#ready')).toHaveText('17'); await expect(page.locator('#missing')).toHaveText('1');
 await page.locator('button[data-tab="register"]').click(); await expect(page.locator('#eventForm')).toBeVisible();
 await page.goto(origin+'/studio/apps/1580/');
 await expect(page.locator('#ready')).toHaveText('1 / 4'); await expect(page.locator('#status')).toHaveText('Kit bloqueado');
 await page.locator('button[data-tab="kit"]').click(); await expect(page.locator('#assetForm')).toBeVisible();
});

test('Studio W3: perdas, ciclo de qualidade e priorização CTI', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/009/');
 await expect(page.locator('#results')).toContainText('85 kg'); await expect(page.locator('#results')).toContainText('15 kg');
 await page.getByRole('button',{name:'Registro',exact:true}).click(); await page.locator('#eid').fill('SIM-QA009'); await page.locator('#grams').fill('5000'); await page.getByRole('button',{name:'Adicionar perda'}).click();
 await page.getByRole('button',{name:'Visão',exact:true}).click(); await expect(page.locator('#results')).toContainText('90 kg');
 await page.goto(origin+'/studio/apps/793/');
 await expect(page.locator('#nomA')).toHaveText('525'); await expect(page.locator('#goodB')).toHaveText('315'); await page.locator('button[data-tab="scenario"]').click(); await expect(page.locator('#addForm')).toBeVisible();
 await page.goto(origin+'/studio/apps/1579/');
 await expect(page.locator('#summary')).toContainText('Capital'); await page.locator('button[data-tab="setup"]').click(); await expect(page.locator('#cellForm')).toBeVisible();
});
 
test('Studio W4: pesagem, fluxo e informação de acolhimento', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/010/');
 await expect(page.locator('#balance')).toContainText('5,80');
 await page.getByRole('button',{name:'Leituras',exact:true}).click();
 await page.locator('#eid').fill('SIM-QA010'); await page.locator('#grams').fill('100200'); await page.getByRole('button',{name:'Adicionar leitura'}).click();
 await page.getByRole('button',{name:'Visão',exact:true}).click(); await expect(page.locator('#balance')).toContainText('6,60');
 await page.goto(origin+'/studio/apps/794/');
 await expect(page.locator('#ontimeA')).toHaveText('2'); await expect(page.locator('#ontimeB')).toHaveText('3');
 await page.locator('button[data-tab="setup"]').click(); await expect(page.locator('#orderForm')).toBeVisible();
 await page.goto(origin+'/studio/apps/1578/');
 await expect(page.locator('input,textarea,form')).toHaveCount(0);
 await expect(page.locator('#always-urgent')).toBeVisible();
 await page.getByRole('button',{name:'Conhecer canais de escuta'}).click();
 await expect(page.locator('a[href="tel:188"]')).toBeVisible();
 await page.locator('#urgent').click(); await expect(page.locator('a[href="tel:192"]').first()).toBeVisible();
});

test('Studio W5: inspeção, grade sintética e funil', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/011/');
 await expect(page.locator('#zones .cell')).toHaveCount(9); await page.locator('#selected').selectOption('P-03'); await expect(page.locator('#selectedStatus')).toContainText('Incompleta');
 await page.getByRole('button',{name:'Registro',exact:true}).click(); await page.locator('#part').selectOption('P-03'); await page.locator('#eid').fill('SIM-QA011'); await page.locator('#zone').selectOption('C3'); await page.getByRole('button',{name:'Registrar observação'}).click(); await page.getByRole('button',{name:'Visão',exact:true}).click(); await expect(page.locator('#selectedStatus')).toContainText('Registro sem anomalia');
 await page.goto(origin+'/studio/apps/795/');
 await expect(page.locator('#candidates')).toHaveText('1'); await expect(page.locator('#uncertain')).toHaveText('6'); await page.locator('button[data-tab="setup"]').click(); await expect(page.locator('#cellForm')).toBeVisible();
 await page.goto(origin+'/studio/apps/1577/');
 await expect(page.locator('#forecast')).toContainText('3.000'); await expect(page.locator('#baseline')).toContainText('5.000'); await page.locator('button[data-tab="opportunities"]').click(); await expect(page.locator('#inputs')).toBeVisible();
});

test('Studio W6: mesmos IDs, integração e prévias sem ação real', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/008/'); await page.getByRole('button',{name:'Sinais',exact:true}).click(); await expect(page.locator('#signalStats')).toContainText('474'); await expect(page.locator('#signalJoin')).toContainText('1 amostras');
 await page.goto(origin+'/studio/apps/1579/'); await expect(page.locator('#allocated')).toContainText('300'); await expect(page.locator('#remaining')).toContainText('100'); await expect(page.locator('#proposals article')).toHaveCount(6);
 await page.goto(origin+'/studio/apps/1580/'); await page.getByRole('button',{name:'Prévia',exact:true}).click(); await expect(page.locator('#artifacts article')).toHaveCount(4); await expect(page.locator('#draftWarning')).toContainText(/fictíci/i);
});

test('Studio W7: fila, kit e checagem sem aptidão', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/012/');
 await expect(page.locator('#timeline .row')).toHaveCount(6); await expect(page.locator('#results')).toContainText('A concluídas'); await expect(page.locator('#results')).toContainText('B concluídas'); await page.getByRole('button',{name:'Cenário',exact:true}).click(); await expect(page.locator('#arrivalsForm')).toBeVisible();
 await page.goto(origin+'/studio/apps/796/');
 await expect(page.locator('#baseline')).toHaveText('5'); await expect(page.locator('#accepted')).toHaveText('3'); await page.locator('button[data-tab="setup"]').click(); await expect(page.locator('#recordForm')).toBeVisible();
 await page.goto(origin+'/studio/apps/1576/'); await page.locator('#start').click(); await expect(page.locator('#questions')).toBeVisible(); await page.locator('button[data-tab="progress"]').click(); await expect(page.locator('#answered')).toHaveText('0');
});

test('Studio W8: lote, rastreamento e rascunho não fiscal', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/013/'); await expect(page.locator('#timeline .row')).toHaveCount(6); await page.getByRole('button',{name:'Cenário',exact:true}).click(); await expect(page.locator('#batchSize')).toHaveValue('2');
 await page.goto(origin+'/studio/apps/797/'); await expect(page.locator('#received')).toHaveText('1'); await expect(page.locator('#missing')).toHaveText('3'); await page.locator('button[data-tab="setup"]').click(); await expect(page.locator('#eventForm')).toBeVisible();
 await page.goto(origin+'/studio/apps/1575/'); await expect(page.locator('#unique')).toHaveText('2'); await expect(page.locator('#duplicates')).toHaveText('1'); await page.locator('button[data-tab="drafts"]').click(); await expect(page.locator('#list')).toContainText(/não fiscal/i);
});

test('Studio W9: registros, acabamento e conceitos visuais', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/014/'); await expect(page.locator('#flow .row')).toHaveCount(3); await page.getByRole('button',{name:'Prova',exact:true}).click(); await expect(page.locator('#logs')).toContainText('Fora de sequência');
 await page.goto(origin+'/studio/apps/798/'); await expect(page.locator('#doneA')).toHaveText('7'); await expect(page.locator('#doneB')).toHaveText('5'); await page.locator('button[data-tab="setup"]').click(); await expect(page.locator('#itemForm')).toBeVisible();
 await page.goto(origin+'/studio/apps/1574/'); await expect(page.locator('#name')).toHaveText('Alto'); await page.getByRole('button',{name:'Nexo',exact:true}).click(); await expect(page.locator('#name')).toHaveText('Nexo'); await page.locator('button[data-tab="analysis"]').click(); await expect(page.locator('#metrics')).toBeVisible();
});

test('Studio W10: checklist, retrospectiva e plano comercial', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/015/'); await expect(page.locator('#records .row')).toHaveCount(5); await page.getByRole('button',{name:'Registro',exact:true}).click(); await expect(page.locator('#identity')).toHaveValue('null');
 await page.goto(origin+'/studio/apps/799/'); await expect(page.locator('#timeA')).toContainText('100'); await expect(page.locator('#timeB')).toContainText('80'); await expect(page.locator('#repsA')).toContainText('5'); await page.locator('button[data-tab="setup"]').click(); await expect(page.locator('#recordForm')).toBeVisible();
 await page.goto(origin+'/studio/apps/1573/'); await expect(page.locator('#recommendation')).toContainText(/evento/i); await page.locator('button[data-tab="drafts"]').click(); await expect(page.locator('#draftList')).toBeVisible();
});

test('Studio W11: inventário administrativo, confirmados e volumes', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/016/'); await expect(page.locator('#units .row')).toHaveCount(3); await page.getByRole('button',{name:'Prova',exact:true}).click(); await expect(page.locator('#logs')).toContainText('Modalidade incompatível');
 await page.goto(origin+'/studio/apps/800/'); await expect(page.locator('#raw')).toHaveText('5'); await expect(page.locator('#confirm')).toHaveText('4'); await page.locator('button[data-tab="setup"]').click(); await expect(page.locator('#componentForm')).toBeVisible();
 await page.goto(origin+'/studio/apps/1572/'); await expect(page.locator('#total')).toHaveText('3'); await expect(page.locator('#pending')).toHaveText('2'); await page.locator('button[data-tab="entry"]').click(); await expect(page.locator('#append')).toBeVisible();
});

test('Studio W12: matriz, contagem e cobertura documental', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/017/'); await expect(page.locator('#matrix')).toContainText('Data declarada vencida'); await page.getByRole('button',{name:'Registro',exact:true}).click(); await expect(page.locator('#confirmed')).toHaveValue('false');
 await page.goto(origin+'/studio/apps/801/'); await expect(page.locator('#expected')).toHaveText('36'); await expect(page.locator('#matched')).toHaveText('34'); await expect(page.locator('#missing')).toHaveText('2');
 await page.goto(origin+'/studio/apps/1571/'); await expect(page.locator('#total')).toHaveText('6'); await expect(page.locator('#gaps')).toHaveText('4'); await page.locator('button[data-tab="entry"]').click(); await expect(page.locator('#observation')).toBeVisible();
});

test('Studio W13: cadeia, orçamento e cobertura cruzada', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/018/'); await expect(page.locator('#summary')).toContainText('3 eventos únicos'); await page.getByRole('button',{name:'Prova',exact:true}).click(); await page.locator('#tamper').click(); await expect(page.locator('#tamperStatus')).toContainText('detectada');
 await page.goto(origin+'/studio/apps/802/'); await expect(page.locator('#total')).toContainText('478'); await page.locator('button[data-tab="setup"]').click(); await expect(page.locator('#itemForm')).toBeVisible();
 await page.goto(origin+'/studio/apps/1570/'); await expect(page.locator('#summary')).toContainText('1/3'); await expect(page.locator('#summary')).toContainText('3 pares pendentes');
});

test('Studio W14: caixas, ocupação e registros documentais', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/019/'); await expect(page.locator('#results')).toContainText('0,95 kg'); await page.getByRole('button',{name:'Registro',exact:true}).click(); await expect(page.locator('#confirmed')).toHaveValue('false');
 await page.goto(origin+'/studio/apps/803/'); await expect(page.locator('#peakA')).toContainText('14'); await page.locator('button[data-tab="setup"]').click(); await expect(page.locator('#lotForm')).toBeVisible();
 await page.goto(origin+'/studio/apps/1569/'); await expect(page.locator('#unique')).toHaveText('6'); await page.locator('button[data-tab="records"]').click(); await expect(page.locator('#pairs')).toBeVisible();
});

test('Studio W15: custódia, etapas e checklist', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/020/'); await expect(page.locator('#tools')).toContainText('Evidência pendente'); await page.getByRole('button',{name:'Registro',exact:true}).click(); await expect(page.locator('#confirmed')).toHaveValue('false');
 await page.goto(origin+'/studio/apps/804/'); await expect(page.locator('#doneA')).toHaveText('7'); await expect(page.locator('#doneB')).toHaveText('3'); await page.locator('button[data-tab="setup"]').click(); await expect(page.locator('#itemForm')).toBeVisible();
 await page.goto(origin+'/studio/apps/1568/'); await expect(page.locator('#baseline')).toHaveText('1'); await expect(page.locator('#complete')).toHaveText('0'); await expect(page.locator('#missing')).toHaveText('4');
});

test('Studio W16: registros, energia declarada e revisões', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/021/'); await expect(page.locator('#matrix')).toContainText('Divergência declarada'); await page.getByRole('button',{name:'Registro',exact:true}).click(); await expect(page.locator('#observation')).toHaveValue('notObserved');
 await page.goto(origin+'/studio/apps/805/'); await expect(page.locator('#raw')).toContainText('700'); await expect(page.locator('#comparable')).toContainText('200'); await page.locator('button[data-tab="setup"]').click(); await expect(page.locator('#recordForm')).toBeVisible();
 await page.goto(origin+'/studio/apps/1567/'); await expect(page.locator('#summary')).toContainText('2 lacunas'); await page.locator('button[data-tab="entry"]').click(); await expect(page.locator('#append')).toBeVisible();
});

test('Studio W17: trilhas, barreiras e tickets', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/022/'); await expect(page.locator('#summary')).toContainText('8 registros esperados'); await page.getByRole('button',{name:'Registro',exact:true}).click(); await expect(page.locator('#confirmed')).toHaveValue('false');
 await page.goto(origin+'/studio/apps/806/'); await expect(page.locator('#total')).toHaveText('5'); await expect(page.locator('#waiting')).toHaveText('2'); await page.locator('button[data-tab="setup"]').click(); await expect(page.locator('#ticketForm')).toBeVisible();
 await page.goto(origin+'/studio/apps/1566/'); await expect(page.locator('#summary')).toContainText('2 tickets'); await page.locator('button[data-tab="entry"]').click(); await expect(page.locator('#confirmed')).toBeVisible();
});

test('Studio W18: requisições, carbono hipotético e Pet Pass', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/023/'); await expect(page.locator('#results')).toContainText('Baixas únicas'); await expect(page.locator('#requests')).toContainText('R1'); await page.getByRole('button',{name:'Registro',exact:true}).click(); await expect(page.locator('#eventForm')).toBeVisible();
 await page.goto(origin+'/studio/apps/807/'); await expect(page.locator('#coverageA')).toHaveText('2/3'); await expect(page.locator('#contrast')).toContainText('Comparação bloqueada');
 await page.goto(origin+'/studio/apps/1565/'); await page.locator('#toPlan').click(); await page.locator('button[data-tab="comparison"]').click(); await expect(page.locator('#base')).toContainText('1.080'); await expect(page.locator('#sub')).toContainText('1.002');
});

test('Studio W19: prazos, revisão documental e composição abstrata', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/024/'); await expect(page.locator('#tools')).toContainText('vencido'); await page.getByRole('button',{name:'Registro',exact:true}).click(); await expect(page.locator('#confirmed')).toHaveValue('false');
 await page.goto(origin+'/studio/apps/808/'); await expect(page.locator('#matched')).toHaveText('2'); await expect(page.locator('#missing')).toHaveText('3');
 await page.goto(origin+'/studio/apps/1564/'); await page.locator('#toRoles').click(); await expect(page.locator('#roleList')).toBeVisible(); await page.locator('#toResult').click(); await expect(page.locator('#status')).toBeVisible();
});

test('Studio W20: pausas, separação e informação pública de apoio', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/025/'); await expect(page.locator('#results')).toContainText('35 min'); await expect(page.locator('#results')).toContainText('25 min'); await page.getByRole('button',{name:'Registro',exact:true}).click(); await expect(page.locator('#confirmed')).toHaveValue('false');
 await page.goto(origin+'/studio/apps/809/'); await expect(page.locator('#expected')).toHaveText('7'); await expect(page.locator('#matched')).toHaveText('5'); await expect(page.locator('#missing')).toHaveText('2');
 await page.goto(origin+'/studio/apps/1563/'); await expect(page.locator('input,textarea,form')).toHaveCount(0); await expect(page.locator('#always-urgent')).toBeVisible(); await page.getByRole('button',{name:'Informações gerais para empresas'}).click(); await expect(page.locator('#intro')).toContainText('Nenhuma informação individual');
});

test('Studio W21: cobertura documental, círculo e busca fictícia', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/026/'); await expect(page.locator('#summary')).toContainText('20.0%'); await page.getByRole('button',{name:'Registro',exact:true}).click(); await expect(page.locator('#confirmed')).toHaveValue('false');
 await page.goto(origin+'/studio/apps/810/'); await expect(page.locator('#geo')).toContainText('314'); await page.locator('button[data-tab="setup"]').click(); await expect(page.locator('#readingForm')).toBeVisible();
 await page.goto(origin+'/studio/apps/1562/'); await page.locator('#query').fill('produção inspeção'); await expect(page.locator('#count')).toContainText('2'); await page.locator('button[data-tab="extract"]').click(); await expect(page.locator('#fields')).toBeVisible();
});

test('Studio W22: quadro, comparação geométrica e documentação', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/027/'); await expect(page.locator('#summary')).toBeVisible();
 await page.goto(origin+'/studio/apps/811/'); await expect(page.locator('#withinInterval')).toContainText('1');
 await page.goto(origin+'/studio/apps/1561/'); await expect(page.locator('#known')).toContainText('3');
});

test('Studio W23: grafo fictício, fluxo e rótulos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/028/'); await expect(page.locator('#cost')).toContainText('5'); await page.getByRole('button',{name:'Registro',exact:true}).click(); await expect(page.locator('#confirmed')).toHaveValue('false');
 await page.goto(origin+'/studio/apps/812/'); await expect(page.locator('#doneA')).toContainText('6'); await expect(page.locator('#doneB')).toContainText('2');
 await page.goto(origin+'/studio/apps/1560/'); await expect(page.locator('#missing')).toContainText('1');
});

test('Studio W24: pedidos, revisão e segmentos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/029/'); await expect(page.locator('#summary')).toContainText('5 pedidos'); await expect(page.locator('#rows')).toContainText('Conflito');
 await page.goto(origin+'/studio/apps/813/'); await expect(page.locator('#documented')).toContainText('2');
 await page.goto(origin+'/studio/apps/1559/'); await expect(page.locator('#summary')).toBeVisible();
});

test('Studio W25: históricos e fontes simbólicas', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/030/'); await expect(page.locator('#summary')).toContainText('4 itens'); await expect(page.locator('#rows')).toContainText('Conflito');
 await page.goto(origin+'/studio/apps/814/'); await expect(page.locator('#covered')).toContainText('8');
 await page.goto(origin+'/studio/apps/1558/'); await expect(page.locator('#coverage')).toBeVisible();
});

test('Studio W26: manifesto, códigos e contagem documental', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/031/'); await expect(page.locator('#summary')).toContainText('2 lotes'); await expect(page.locator('#rows')).toContainText('Fora do manifesto');
 await page.goto(origin+'/studio/apps/815/'); await expect(page.locator('#documented')).toContainText('1');
 await page.goto(origin+'/studio/apps/1557/'); await expect(page.locator('#received')).toContainText('2');
});

test('Studio W27: intervalos, consenso e etiquetas', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/032/'); await expect(page.locator('#balance')).toContainText('-2 a 8');
 await page.goto(origin+'/studio/apps/816/'); await expect(page.locator('#consensus')).toContainText('2');
 await page.goto(origin+'/studio/apps/1556/'); await expect(page.locator('#unknown')).toContainText('3');
});

test('Studio W28: custos, fichas e versões', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/033/'); await expect(page.locator('#summary')).toContainText('sem ordem estrita');
 await page.goto(origin+'/studio/apps/817/'); await expect(page.locator('#reviewed')).toContainText('2');
 await page.goto(origin+'/studio/apps/1555/'); await expect(page.locator('#coverage')).toBeVisible();
});

test('Studio W29: estoque, indicador e metadados', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/034/'); await expect(page.locator('#summary')).toContainText('Total: 15');
 await page.goto(origin+'/studio/apps/818/'); await expect(page.locator('#oee')).toContainText('54');
 await page.goto(origin+'/studio/apps/1554/'); await expect(page.locator('#coverage')).toBeVisible();
});

test('Studio W30: pedidos, separação e fixtures', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/035/'); await expect(page.locator('#summary')).toContainText('1 conflito');
 await page.goto(origin+'/studio/apps/819/'); await expect(page.locator('#exactUnit')).toContainText('3');
 await page.goto(origin+'/studio/apps/1553/'); await expect(page.locator('#summary')).toBeVisible();
});

test('Studio W31: inventário, intervalos e relato fictício', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/036/'); await expect(page.locator('#summary')).toContainText('5 códigos'); await expect(page.locator('#rows')).toContainText('Diverge');
 await page.goto(origin+'/studio/apps/820/'); await expect(page.locator('#eligible')).toContainText('3');
 await page.goto(origin+'/studio/apps/1552/'); await expect(page.locator('#archivedCount')).toContainText('1');
});

test('Studio W32: fusão local, fila e ocorrências', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/037/'); await expect(page.locator('#summary')).toContainText('3 registros'); await expect(page.locator('#rows')).toContainText('Conflito');
 await page.goto(origin+'/studio/apps/821/'); await expect(page.locator('#peak')).toContainText('3');
 await page.goto(origin+'/studio/apps/1551/'); await expect(page.locator('#summary')).toBeVisible();
});

test('Studio W33: fichas, intervalos e versões', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/038/'); await expect(page.locator('#summary')).toContainText('6 fichas'); await expect(page.locator('#rows')).toContainText('Conflito');
 await page.goto(origin+'/studio/apps/822/'); await expect(page.locator('#nominal')).toContainText('3');
 await page.goto(origin+'/studio/apps/1550/'); await expect(page.locator('#summary')).toBeVisible();
});

test('Studio W34: busca, metadados e cobertura', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/039/'); await page.locator('#query').fill('codigo grupo'); await expect(page.locator('#summary')).toContainText('2 de 4');
 await page.goto(origin+'/studio/apps/823/'); await expect(page.locator('main')).toBeVisible();
 await page.goto(origin+'/studio/apps/1549/'); await expect(page.locator('#summary')).toBeVisible();
});

test('Studio W35: faixa, partição e custos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/040/'); await expect(page.locator('#summary')).toContainText('5 itens'); await expect(page.locator('#rows')).toContainText('Desconhecido');
 await page.goto(origin+'/studio/apps/824/'); await expect(page.locator('#matched')).toContainText('3');
 await page.goto(origin+'/studio/apps/1548/'); await expect(page.locator('#cost')).toBeVisible();
});

test('Studio W36: manifesto, histórico e metadados', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/041/'); await expect(page.locator('#summary')).toContainText('5 previstos'); await expect(page.locator('#rows')).toContainText('Fora do manifesto');
 await page.goto(origin+'/studio/apps/825/'); await expect(page.locator('main')).toBeVisible();
 await page.goto(origin+'/studio/apps/1547/'); await expect(page.locator('#summary')).toBeVisible();
});

test('Studio W37: orçamento, rótulos e pendências', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/042/'); await expect(page.locator('#summary')).toContainText('inconclusivo'); await page.getByRole('button',{name:'Remover item fictício X3'}).click(); await expect(page.locator('#summary')).toContainText('Dentro');
 await page.goto(origin+'/studio/apps/826/'); await expect(page.locator('main')).toBeVisible();
 await page.goto(origin+'/studio/apps/1546/'); await expect(page.locator('#summary')).toBeVisible();
});

test('Studio W38: custódia, solicitações e requisitos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/043/'); await expect(page.locator('#summary')).toContainText('3 aceitos'); await expect(page.locator('#summary')).toContainText('2 rejeitados');
 await page.goto(origin+'/studio/apps/827/'); await expect(page.locator('main')).toBeVisible();
 await page.goto(origin+'/studio/apps/1545/'); await expect(page.locator('#summary')).toBeVisible();
});

test('Studio W39: registro, horizonte e checklist', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/044/'); await expect(page.locator('#summary')).toContainText('3 aceitos'); await expect(page.locator('#summary')).toContainText('3 rejeitados');
 await page.goto(origin+'/studio/apps/828/'); await expect(page.locator('main')).toBeVisible();
 await page.goto(origin+'/studio/apps/1544/'); await expect(page.locator('#summary')).toBeVisible();
});

test('Studio W40: vínculos, meta e custos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/045/'); await expect(page.locator('#summary')).toContainText('5 solicitações'); await page.getByRole('button',{name:'Remover solicitação fictícia R2'}).click(); await expect(page.locator('#summary')).toContainText('4 solicitações');
 await page.goto(origin+'/studio/apps/829/'); await expect(page.locator('main')).toBeVisible();
 await page.goto(origin+'/studio/apps/1543/'); await expect(page.locator('#summary')).toBeVisible();
});

test('Studio W41: ordenação e cobertura documental', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/046/'); await expect(page.locator('#summary')).toContainText('3 comparáveis'); await expect(page.locator('#ranked .row').first()).toContainText('X2');
 await page.goto(origin+'/studio/apps/830/'); await expect(page.locator('main')).toBeVisible();
 await page.goto(origin+'/studio/apps/1542/'); await expect(page.locator('#summary')).toBeVisible();
});

test('Studio W42: painel e documentos fictícios', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/047/'); await expect(page.locator('#summary')).toContainText('40%');
 await page.goto(origin+'/studio/apps/831/'); await expect(page.locator('main')).toBeVisible();
 await page.goto(origin+'/studio/apps/1541/'); await expect(page.locator('#summary')).toBeVisible();
});

test('Studio W43: ciclo documental e fixtures', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/048/'); await expect(page.locator('#summary')).toContainText('4 aceitos'); await expect(page.locator('#summary')).toContainText('2 rejeitados');
 await page.goto(origin+'/studio/apps/832/'); await expect(page.locator('main')).toBeVisible();
 await page.goto(origin+'/studio/apps/1540/'); await expect(page.locator('#summary')).toBeVisible();
});

test('Studio W44: progresso e relações abstratas', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/049/'); await expect(page.locator('#summary')).toContainText('3 OS fictícias'); await expect(page.locator('#results')).toContainText('25%');
 await page.goto(origin+'/studio/apps/833/'); await expect(page.locator('main')).toBeVisible();
 await page.goto(origin+'/studio/apps/1539/'); await expect(page.locator('#summary')).toBeVisible();
});

test('Studio W45: categorias, lotes e metadados', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/050/'); await expect(page.locator('#summary')).toContainText('2 declarados');
 await page.goto(origin+'/studio/apps/834/'); await expect(page.locator('main')).toBeVisible();
 await page.goto(origin+'/studio/apps/1538/'); await expect(page.locator('#summary')).toBeVisible();
});

test('Studio W46: valores, versões e fluxo fictício', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/051/'); await expect(page.locator('#summary')).toBeVisible();
 await page.goto(origin+'/studio/apps/835/'); await expect(page.locator('main')).toBeVisible();
 await page.goto(origin+'/studio/apps/1537/'); await expect(page.locator('#state')).toBeVisible(); await expect(page.locator('#contrast')).toBeVisible();
});

test('Studio W47: geometria, política e conciliação', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/052/'); await expect(page.locator('main')).toBeVisible();
 await page.goto(origin+'/studio/apps/836/'); await expect(page.locator('main')).toBeVisible();
 await page.goto(origin+'/studio/apps/1536/'); await expect(page.locator('#summary')).toBeVisible();
});
test('Studio: pesquisa e paginação mobile, escopos explícitos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/');
 await expect(page.locator('#studioMatches')).toContainText('Página 1');
 await expect(page.locator('#solucoes article.card:visible')).toHaveCount(12);
 await page.locator('#studioNext').click(); await expect(page.locator('#studioMatches')).toContainText('Página 2');
 await page.locator('#studioQuery').fill('#12906'); await expect(page.locator('#studioMatches')).toContainText('1 resultados');
 await expect(page.locator('#solucoes article.card:visible')).toHaveCount(1);
 await expect(page.locator('#solucoes article.card:visible .scope-badge')).toContainText('Recorte parcial');
 await page.locator('#studioScope').selectOption('initial'); await expect(page.locator('#studioMatches')).toContainText('Nenhum resultado');
 await page.locator('#studioScope').selectOption('all'); await page.locator('#studioQuery').fill('');
 await expect(page.locator('#studioMatches')).toContainText('Página 1');
});

test('Studio W48: índices e documentação', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/apps/053/'); await expect(page.locator('main')).toBeVisible();
 await page.goto(origin+'/studio/apps/837/'); await expect(page.locator('main')).toBeVisible();
 await page.goto(origin+'/studio/apps/1535/'); await expect(page.locator('#summary')).toBeVisible();
});

test('Studio W49: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/054/');
await expect(page.locator('#summary')).toContainText('4 aceitas');
await expect(page.locator('#summary')).toContainText('3 rejeitadas');
await expect(page.locator('#summary')).toContainText('final 2,2');
await page.goto(origin+'/studio/apps/838/');
await expect(page.locator('h1')).toContainText('Checklist documental');
await expect(page.locator('#matched')).toContainText('2');
await expect(page.locator('#expected')).toContainText('6');
await page.goto(origin+'/studio/apps/1534/');
await expect(page.locator('h1')).toContainText('Acervo de referências');
await expect(page.locator('#summary')).toContainText('2 de 3 categorias');
});

test('Studio W50: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/055/');
await expect(page.locator('#summary')).toContainText('2 atendimentos simulados');
await expect(page.locator('#summary')).toContainText('5 não atendidas');
await expect(page.locator('#balances')).toContainText('A · saldo fictício 5');
await page.goto(origin+'/studio/apps/839/');
await expect(page.locator('h1')).toContainText('Unidade não é pacote');
await expect(page.locator('#unitExcess')).toContainText('2');
await expect(page.locator('#packMissing')).toContainText('1');
await page.goto(origin+'/studio/apps/1533/');
await expect(page.locator('h1')).toContainText('Somas declaradas');
await expect(page.locator('#total')).toContainText('120');
});

test('Studio W51: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/056/');
await expect(page.locator('#summary')).toContainText('4 aceitos');
await expect(page.locator('#summary')).toContainText('2 rejeitados');
await expect(page.locator('#rows')).toContainText('razão de perda 40%');
await page.goto(origin+'/studio/apps/840/');
await expect(page.locator('h1')).toContainText('revisão vinculada');
await expect(page.locator('#unitExcess')).toContainText('2 → 0');
await expect(page.locator('#packMissing')).toContainText('1 → 0');
await page.goto(origin+'/studio/apps/1532/');
await expect(page.locator('h1')).toContainText('Revisões documentais');
await expect(page.locator('#summary')).toContainText('3 de 4 documentos');
});

test('Studio W52: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/057/');
await expect(page.locator('#summary')).toContainText('1 comparáveis completos');
await expect(page.locator('#summary')).toContainText('2 parciais');
await expect(page.locator('#rows')).toContainText('delta saldo 1');
await page.goto(origin+'/studio/apps/841/');
await expect(page.locator('h1')).toContainText('Referência cadastrada?');
await expect(page.locator('#refs')).toContainText('4');
await expect(page.locator('#pairs')).toContainText('1');
await page.goto(origin+'/studio/apps/1531/');
await expect(page.locator('h1')).toContainText('Recibos e registros');
await expect(page.locator('#summary')).toContainText('1 de 3 grupos fictícios');
});

test('Studio W53: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/058/');
await expect(page.locator('#summary')).toContainText('3 completos');
await expect(page.locator('#summary')).toContainText('2 parciais');
await expect(page.locator('#rows')).toContainText('produto escalar -5');
await page.goto(origin+'/studio/apps/842/');
await expect(page.locator('h1')).toContainText('Grades binárias fictícias');
await expect(page.locator('#different')).toContainText('2');
await expect(page.locator('#compareGrid .tile')).toHaveCount(16);
await page.goto(origin+'/studio/apps/1530/');
await expect(page.locator('h1')).toContainText('Comparar referências');
await expect(page.locator('#summary')).toContainText('2 de 4 categorias');
});

test('Studio W54: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/059/');
await expect(page.locator('#summary')).toContainText('1 comparáveis completos');
await expect(page.locator('#summary')).toContainText('2 cenário ausente');
await expect(page.locator('#rows')).toContainText('delta custo 80');
await page.goto(origin+'/studio/apps/843/');
await expect(page.locator('h1')).toContainText('Painel de contagens declaradas');
await expect(page.locator('#declaredTotal')).toContainText('23');
await expect(page.locator('#chart .chartrow')).toHaveCount(3);
await page.goto(origin+'/studio/apps/1529/');
await expect(page.locator('h1')).toContainText('Fila documental');
await expect(page.locator('#summary')).toContainText('4 de 5 solicitações');
});

test('Studio W55: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/060/');
await expect(page.locator('#summary')).toContainText('6 aceitos');
await expect(page.locator('#summary')).toContainText('6 recusados');
await expect(page.locator('#rows')).toContainText('I3 · Não registrado');
await page.goto(origin+'/studio/apps/844/');
await expect(page.locator('h1')).toContainText('Evidências: completas ou não?');
await expect(page.locator('#recorded')).toContainText('5');
await expect(page.locator('#expected')).toContainText('12');
await page.goto(origin+'/studio/apps/1528/');
await expect(page.locator('h1')).toContainText('Conciliação de contagens');
await expect(page.locator('#summary')).toContainText('2 de 4 grupos');
});

test('Studio W56: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/061/');
await expect(page.locator('#summary')).toContainText('2 versões');
await expect(page.locator('#results')).toContainText('50%');
await expect(page.locator('#results')).toContainText('25%');
await page.goto(origin+'/studio/apps/845/');
await expect(page.locator('h1')).toContainText('Um ID, uma quantidade');
await expect(page.locator('#raw')).toContainText('23');
await expect(page.locator('#declared')).toContainText('13');
await page.goto(origin+'/studio/apps/1527/');
await expect(page.locator('h1')).toContainText('Tickets fictícios');
await expect(page.locator('#order')).toContainText('A · B');
});

test('Studio W57: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/062/');
await expect(page.locator('#summary')).toContainText('5 códigos · 1 reenvios');
await page.locator('#tab2').click();
await expect(page.locator('#records')).toContainText('A / E1');
await page.goto(origin+'/studio/apps/846/');
await expect(page.locator('h1')).toContainText('Cenários de custos simbólicos');
await expect(page.locator('#knownA')).toContainText('[6, 10]');
await expect(page.locator('#delta')).toContainText('Indisponível');
await page.goto(origin+'/studio/apps/1526/');
await expect(page.locator('h1')).toContainText('Trilha de declarações');
await expect(page.locator('#summary')).toContainText('3 de 5 itens');
});

test('Studio W58: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/063/');
await expect(page.locator('#summary')).toContainText('4 códigos · 2 lacunas · 1 reenvio(s)');
await page.locator('#tab2').click();
await expect(page.locator('#records')).toContainText('C1 / A');
await page.goto(origin+'/studio/apps/847/');
await expect(page.locator('h1')).toContainText('Esquema A × Esquema B');
await expect(page.locator('#compatible')).toContainText('1');
await expect(page.locator('#ambiguous')).toContainText('2');
await page.goto(origin+'/studio/apps/1525/');
await expect(page.locator('h1')).toContainText('Prancheta de conceito');
await expect(page.locator('#progress')).toContainText('0 de 6 itens');
});

test('Studio W59: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/064/');
await expect(page.locator('#summary')).toContainText('5 grupos documentais · 1 reenvio(s)');
await page.locator('#tab2').click();
await expect(page.locator('#records')).toContainText('R1 · G1:T1:C1');
await page.goto(origin+'/studio/apps/848/');
await expect(page.locator('h1')).toContainText('Registros A e B');
await expect(page.locator('#difference')).toContainText('0');
await expect(page.locator('#absolute')).toContainText('4');
await page.goto(origin+'/studio/apps/1524/');
await expect(page.locator('h1')).toContainText('Prancheta A/B');
await expect(page.locator('#diff')).toContainText('3 de 3 campos');
});

test('Studio W60: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/065/');
await expect(page.locator('#summary')).toContainText('5 documentos/versões · 1 reenvio(s)');
await page.locator('#tab2').click();
await expect(page.locator('#records')).toContainText('R1 · D1:V1');
await page.goto(origin+'/studio/apps/849/');
await expect(page.locator('h1')).toContainText('Painel de cobertura documental');
await expect(page.locator('#refs')).toContainText('4');
await expect(page.locator('#paired')).toContainText('2');
await page.goto(origin+'/studio/apps/1523/');
await expect(page.locator('h1')).toContainText('Versões de conteúdo');
await expect(page.locator('#summary')).toContainText('2 de 3 ativos');
});

test('Studio W61: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/066/');
await expect(page.locator('#summary')).toContainText('5 pares documentais · 1 reenvio(s)');
await page.locator('#tab2').click();
await expect(page.locator('#records')).toContainText('R1 · I1:D1');
await page.goto(origin+'/studio/apps/850/');
await expect(page.locator('h1')).toContainText('Painel de intervalos simbólicos');
await expect(page.locator('#known')).toContainText('[4, 9]');
await expect(page.locator('#integral')).toContainText('Indisponível');
await page.goto(origin+'/studio/apps/1522/');
await expect(page.locator('h1')).toContainText('Conjuntos de índices');
await expect(page.locator('#compared')).toContainText('1 / 3 conjuntos comparados');
});

test('Studio W62: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/067/');
await expect(page.locator('#summary')).toContainText('2 de 4 códigos · 1 reenvio(s)');
await page.locator('#query').fill('BETA'); await page.locator('#queryForm button').click();
await expect(page.locator('#summary')).toContainText('1 de 4 códigos');
await page.goto(origin+'/studio/apps/851/');
await expect(page.locator('h1')).toContainText('Retângulos abstratos');
await expect(page.locator('#overlap')).toContainText('1');
await expect(page.locator('#diagram rect')).toHaveCount(3);
await page.goto(origin+'/studio/apps/1521/');
await expect(page.locator('h1')).toContainText('Matriz de referências');
await expect(page.locator('#summary')).toContainText('3 versões fictícias');
});

test('Studio W63: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/068/');
await expect(page.locator('#summary')).toContainText('3 códigos · 4 registros atuais · 1 reenvio(s)');
await page.locator('#tab2').click();
await expect(page.locator('#records')).toContainText('E1 · I1');
await page.goto(origin+'/studio/apps/852/');
await expect(page.locator('h1')).toContainText('Cobertura de documentos');
await expect(page.locator('#matched')).toContainText('2');
await expect(page.locator('#expected')).toContainText('6');
await page.goto(origin+'/studio/apps/1520/');
await expect(page.locator('h1')).toContainText('Cartões de lógica');
await expect(page.locator('#progress')).toContainText('0 / 6');
});

test('Studio W64: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/069/');
await expect(page.locator('#summary')).toContainText('5 códigos · 1 reenvio(s)');
await page.locator('#tab2').click();
await expect(page.locator('#records')).toContainText('A / E1 · revisão 1');
await page.goto(origin+'/studio/apps/853/');
await expect(page.locator('h1')).toContainText('Prancheta visual abstrata');
await expect(page.locator('#board .artcard')).toHaveCount(3);
await expect(page.locator('#checkedCount')).toContainText('2');
await page.goto(origin+'/studio/apps/1519/');
await expect(page.locator('h1')).toContainText('Micro-aula abstrata');
await expect(page.locator('#total')).toContainText('4 min');
});

test('Studio W65: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/070/');
await expect(page.locator('#summary')).toContainText('3 códigos · 5 aceitos · 4 rejeitados');
await page.locator('#tab2').click();
await expect(page.locator('#records')).toContainText('E1 · I1');
await page.goto(origin+'/studio/apps/854/');
await expect(page.locator('h1')).toContainText('Quantos registros coincidem?');
await expect(page.locator('#missing')).toContainText('1');
await expect(page.locator('#excess')).toContainText('1');
await page.goto(origin+'/studio/apps/1518/');
await expect(page.locator('h1')).toContainText('Prancheta temática');
await expect(page.locator('#summary')).toContainText('3 de 3 cartões');
});

test('Studio W66: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/071/');
await expect(page.locator('#summary')).toContainText('3 códigos · 3 aceitos · 4 rejeitados');
await page.locator('#tab2').click();
await expect(page.locator('#records')).toContainText('E1 · I1');
await page.goto(origin+'/studio/apps/855/');
await expect(page.locator('h1')).toContainText('Versões de cobertura documental');
await expect(page.locator('#matched')).toContainText('2 → 4');
await expect(page.locator('#active')).toContainText('B · 4/6');
await page.goto(origin+'/studio/apps/1517/');
await expect(page.locator('h1')).toContainText('Sequências documentais');
await expect(page.locator('#deltaAbandon')).toContainText('1');
});

test('Studio W67: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/072/');
await expect(page.locator('#summary')).toContainText('3 códigos · 2 aceitos · 4 rejeitados');
await page.locator('#tab2').click();
await expect(page.locator('#records')).toContainText('R1 · I1 · sequência 1 · revisão 1');
await page.goto(origin+'/studio/apps/856/');
await expect(page.locator('h1')).toContainText('Relatório documental fictício');
await expect(page.locator('#refs')).toContainText('2');
await expect(page.locator('#reportText')).toContainText('RELATÓRIO DOCUMENTAL FICTÍCIO — SEM AUTORIZAÇÃO');
await page.goto(origin+'/studio/apps/1516/');
await expect(page.locator('h1')).toContainText('União de índices');
await expect(page.locator('#union')).toContainText('9');
});

test('Studio W68: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/073/');
await expect(page.locator('#summary')).toContainText('6000 de 6000 códigos · 12 nesta página');
await page.locator('#query').fill('rotulo G01'); await page.locator('#queryForm button').click();
await expect(page.locator('#summary')).toContainText('300 de 6000 códigos');
await page.goto(origin+'/studio/apps/857/');
await expect(page.locator('h1')).toContainText('Valores simbólicos: previsto × declarado');
await expect(page.locator('#net')).toContainText('0');
await expect(page.locator('#absolute')).toContainText('4');
await page.goto(origin+'/studio/apps/1515/');
await expect(page.locator('h1')).toContainText('Percurso de exemplos');
await expect(page.locator('#expression')).toContainText('V AND V');
});

test('Studio W69: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/074/');
await expect(page.locator('#summary')).toContainText('Código encontrado · 3 códigos · 1 reenvio(s)');
await page.locator('#query').fill('C0'); await page.locator('#queryForm button').click();
await expect(page.locator('#summary')).toContainText('Código não encontrado');
await page.goto(origin+'/studio/apps/858/');
await expect(page.locator('h1')).toContainText('Duas pranchetas abstratas');
await expect(page.locator('#paletteDiff')).toContainText('4');
await expect(page.locator('#rightBoard .artcard')).toHaveCount(3);
await page.goto(origin+'/studio/apps/1514/');
await expect(page.locator('h1')).toContainText('Mapa de conteúdos');
await expect(page.locator('#total')).toContainText('4 / 9 referências');
});

test('Studio W70: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/075/');
await expect(page.locator('#summary')).toContainText('4 lotes · 3 aceitos · 3 rejeitados');
await page.locator('#tab2').click();
await expect(page.locator('#records')).toContainText('E1 · L1');
await page.goto(origin+'/studio/apps/859/');
await expect(page.locator('h1')).toContainText('Editor de composição abstrata');
await expect(page.locator('#paletteCount')).toContainText('3');
await expect(page.locator('#board .artcard')).toHaveCount(3);
await page.goto(origin+'/studio/apps/1513/');
await expect(page.locator('h1')).toContainText('Quadro de versões');
await expect(page.locator('#summary')).toContainText('2 de 3 marcadores');
});

test('Studio W71: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/076/');
await expect(page.locator('#summary')).toContainText('4 documentos/versões · 1 reenvio(s)');
await page.locator('#tab2').click();
await expect(page.locator('#records')).toContainText('X · A:V1');
await page.goto(origin+'/studio/apps/860/');
await expect(page.locator('h1')).toContainText('Lacunas por campo documental');
await expect(page.locator('#refs')).toContainText('2');
await expect(page.locator('#pairs')).toContainText('1');
await page.goto(origin+'/studio/apps/1512/');
await expect(page.locator('h1')).toContainText('Agenda simbólica');
await expect(page.locator('#summary')).toContainText('1 de 9 células');
});

test('Studio W72: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/077/');
await expect(page.locator('#summary')).toContainText('3 códigos · 1 coincidente(s) · 1 divergente(s) · 1 lacuna(s)');
await page.locator('#query').fill('C0'); await page.locator('#queryForm button').click();
await expect(page.locator('#result')).toContainText('Código não encontrado');
await page.goto(origin+'/studio/apps/861/');
await expect(page.locator('h1')).toContainText('Conferência documental A/B');
await expect(page.locator('#matched')).toContainText('1');
await expect(page.locator('#missing')).toContainText('2');
await page.goto(origin+'/studio/apps/1511/');
await expect(page.locator('h1')).toContainText('Inventário de documentos');
await expect(page.locator('#summary')).toContainText('3 de 4 documentos');
});

test('Studio W73: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/078/');
await expect(page.locator('#summary')).toContainText('7 códigos · 3 comparáveis · 1 reenvio(s)');
await page.locator('#tab2').click();
await expect(page.locator('#records')).toContainText('A / A · revisão 1');
await page.goto(origin+'/studio/apps/862/');
await expect(page.locator('h1')).toContainText('Parser de texto fictício');
await expect(page.locator('#ambiguous')).toContainText('1');
await expect(page.locator('#errors')).toContainText('2');
await page.goto(origin+'/studio/apps/1510/');
await expect(page.locator('h1')).toContainText('Cartões de convivência');
await expect(page.locator('#position')).toContainText('Cartão 1 de 4');
});

test('Studio W74: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/079/');
await expect(page.locator('#summary')).toContainText('5 códigos · 1 reenvio(s)');
await page.locator('#tab2').click();
await expect(page.locator('#records')).toContainText('Prevista / C1');
await page.goto(origin+'/studio/apps/863/');
await expect(page.locator('h1')).toContainText('Metadados por origem documental');
await expect(page.locator('#partitions')).toContainText('2 com lacuna');
await expect(page.locator('#partitions')).toContainText('Desconhecidos');
await page.goto(origin+'/studio/apps/1509/');
await expect(page.locator('h1')).toContainText('Leitura de convivência');
await expect(page.locator('#summary')).toContainText('4 cartão');
});

test('Studio W75: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/080/');
await expect(page.locator('#summary')).toContainText('3 códigos · 1 coincidente(s) · 1 divergente(s) · 1 lacuna(s)');
await expect(page.locator('#lots')).toContainText('Lote L2');
await expect(page.locator('#groups')).toContainText('Grupo G2');
await page.goto(origin+'/studio/apps/864/');
await expect(page.locator('h1')).toContainText('Séries de índices fictícios');
await expect(page.locator('#coverage')).toContainText('3/4');
await expect(page.locator('#missing')).toContainText('1');
await page.goto(origin+'/studio/apps/1508/');
await expect(page.locator('h1')).toContainText('Vitrine de conceitos');
await expect(page.locator('#delta')).toContainText('-1 créditos fictícios');
});

test('Studio W76: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/081/');
await expect(page.locator('#summary')).toContainText('5 códigos · 2 comparáveis · 1 reenvio(s)');
await expect(page.locator('#groups')).toContainText('Grupo G1');
await expect(page.locator('#groups')).toContainText('Grupo G2');
await page.goto(origin+'/studio/apps/865/');
await expect(page.locator('h1')).toContainText('Taxonomia de rótulos fictícios');
await expect(page.locator('#before')).toContainText('4');
await expect(page.locator('#after')).toContainText('3');
await page.goto(origin+'/studio/apps/1507/');
await expect(page.locator('h1')).toContainText('Histórico de documentos');
await expect(page.locator('#summary')).toContainText('3 de 4 documentos');
});

test('Studio W77: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/082/');
await expect(page.locator('#summary')).toContainText('6 janelas · 4 aplicadas · 2 rejeitadas');
await page.locator('#tab2').click();
await expect(page.locator('#records')).toContainText('X1 · A');
await page.goto(origin+'/studio/apps/866/');
await expect(page.locator('h1')).toContainText('Conciliação de tickets fictícios');
await expect(page.locator('#matched')).toContainText('1');
await expect(page.locator('#conflict')).toContainText('1');
await page.goto(origin+'/studio/apps/1506/');
await expect(page.locator('h1')).toContainText('Formas por estado');
await expect(page.locator('#summary')).toContainText('2 de 3 formas');
});

test('Studio W78: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/083/');
await expect(page.locator('#summary')).toContainText('5 códigos · 1 reenvio(s)');
await page.locator('#query').fill('C0'); await page.locator('#queryForm button').click();
await expect(page.locator('#result')).toContainText('Código não encontrado');
await page.goto(origin+'/studio/apps/867/');
await expect(page.locator('h1')).toContainText('Catálogo informativo fictício');
await expect(page.locator('#questionList button')).toHaveCount(6);
await expect(page.locator('#response')).toContainText('Selecione uma pergunta');
await page.goto(origin+'/studio/apps/1505/');
await expect(page.locator('h1')).toContainText('Registros A/B');
await expect(page.locator('#summary')).toContainText('1 de 3 IDs');
});

test('Studio W79: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/084/');
await expect(page.locator('#summary')).toContainText('3 códigos · 4 aceitos · 2 rejeitados');
await page.locator('#tab2').click();
await expect(page.locator('#records')).toContainText('E1 · I1');
await page.goto(origin+'/studio/apps/868/');
await expect(page.locator('h1')).toContainText('Biblioteca editorial fictícia');
await expect(page.locator('#coverage')).toContainText('2/6');
await expect(page.locator('#questionList button')).toHaveCount(6);
await page.goto(origin+'/studio/apps/1504/');
await expect(page.locator('h1')).toContainText('Frações de séries');
await expect(page.locator('#summary')).toContainText('1 de 2 séries');
});

test('Studio W80: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/085/');
await expect(page.locator('#summary')).toContainText('9 pares documentais · 1 reenvio(s)');
await page.locator('#tab2').click();
await expect(page.locator('#records')).toContainText('R1 · I1 / A');
await page.goto(origin+'/studio/apps/869/');
await expect(page.locator('h1')).toContainText('Cobertura documental por versão');
await expect(page.locator('#versionGroups')).toContainText('1/3 coincidentes');
await expect(page.locator('#versionGroups')).toContainText('0/3 coincidentes');
await page.goto(origin+'/studio/apps/1503/');
await expect(page.locator('h1')).toContainText('Cobertura multiversão');
await expect(page.locator('#summary')).toContainText('4 documentos');
});

test('Studio W81: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/086/');
await expect(page.locator('#summary')).toContainText('4 documentos/versões · 1 reenvio(s)');
await expect(page.locator('#filterSummary')).toContainText('3 de 4 pares exibidos');
await page.locator('#versionFilter').selectOption('V2'); await expect(page.locator('#filterSummary')).toContainText('1 de 4 pares exibidos');
await page.goto(origin+'/studio/apps/870/');
await expect(page.locator('h1')).toContainText('Cobertura documental por referência');
await expect(page.locator('#referenceGroups')).toContainText('1/3 coincidentes');
await expect(page.locator('#referenceGroups')).toContainText('0/3 coincidentes');
await page.goto(origin+'/studio/apps/1502/');
await expect(page.locator('h1')).toContainText('Lacunas de metadados');
await expect(page.locator('#summary')).toContainText('12 células');
});

test('Studio W82: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/087/');
await expect(page.locator('#summary')).toContainText('3 códigos · 4 aceitos · 1 rejeitados');
await page.locator('#query').fill('M010'); await page.locator('#queryForm button').click();
await expect(page.locator('#result')).toContainText('Localização declarada: Desconhecida');
await page.goto(origin+'/studio/apps/871/');
await expect(page.locator('h1')).toContainText('Matriz de índices fictícios');
await expect(page.locator('#coverage')).toContainText('4/5');
await expect(page.locator('#frontier')).toContainText('3');
await page.goto(origin+'/studio/apps/1501/');
await expect(page.locator('h1')).toContainText('Caixa de tokens');
await expect(page.locator('#balance')).toContainText('0 / 5 tokens');
});

test('Studio W83: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/088/');
await expect(page.locator('#summary')).toContainText('3 códigos · 4 aceitos · 1 rejeitados');
await page.locator('#siteFilter').selectOption('B');
await expect(page.locator('#filterSummary')).toContainText('1 de 3 códigos exibidos');
await page.goto(origin+'/studio/apps/872/');
await expect(page.locator('h1')).toContainText('Requisitos documentais fictícios');
await expect(page.locator('#comparison')).toContainText('ALT-1 · 2/3 coincidentes');
await expect(page.locator('#comparison')).toContainText('ALT-2 · 1/3 coincidentes');
await page.goto(origin+'/studio/apps/1500/');
await expect(page.locator('h1')).toContainText('Comandos de texto');
await expect(page.locator('#cardState')).toContainText('Visível · Lavanda');
});

test('Studio W84: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/089/');
await expect(page.locator('#summary')).toContainText('3 ordens · 4 aceitos · 4 rejeitados');
await expect(page.locator('#events')).toContainText('FIFO declarado: L2: 4, L1: 2');
await expect(page.locator('#orders')).toContainText('OP2 / C1 · Aberta');
await page.goto(origin+'/studio/apps/873/');
await expect(page.locator('h1')).toContainText('Durações e retrabalhos declarados');
await expect(page.locator('#median')).toContainText('8');
await expect(page.locator('#p90')).toContainText('20');
await page.goto(origin+'/studio/apps/1499/');
await expect(page.locator('h1')).toContainText('Painel de tickets');
await expect(page.locator('#summary')).toContainText('2 registros fictícios ativos');
});

test('Studio W85: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/090/');
await expect(page.locator('#summary')).toContainText('3 códigos · 2 registros aceitos · 3 registros rejeitados');
await page.locator('#query').fill('C01'); await page.locator('#mode').selectOption('PARTIAL'); await page.locator('#queryForm button').click();
await expect(page.locator('#filterSummary')).toContainText('2 de 3 códigos exibidos');
await page.goto(origin+'/studio/apps/874/');
await expect(page.locator('h1')).toContainText('Sensibilidade de índices fictícios');
await expect(page.locator('#lowest')).toContainText('O-2');
await expect(page.locator('#sensitivity')).toContainText('O-1, O-4');
await page.goto(origin+'/studio/apps/1498/');
await expect(page.locator('h1')).toContainText('Painel de séries declaradas');
await expect(page.locator('#summary')).toContainText('4 de 8 células');
});

test('Studio W86: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/091/');
await expect(page.locator('#summary')).toContainText('3 códigos · 5 zonas aceitas · 2 zonas rejeitadas');
await page.locator('#zoneFilter').fill('ZA'); await page.locator('#zoneFilterButton').click();
await expect(page.locator('#filterSummary')).toContainText('1 de 3 códigos exibidos');
await page.goto(origin+'/studio/apps/875/');
await expect(page.locator('h1')).toContainText('Pedidos e disponibilidade fictícios');
await expect(page.locator('#unmet')).toContainText('6');
await expect(page.locator('#cells')).toContainText('3/6');
await page.goto(origin+'/studio/apps/1497/');
await expect(page.locator('h1')).toContainText('Explorador de associação');
await expect(page.locator('#summary')).toContainText('4 de 6 pares');
});

test('Studio: cinco estudos isolados por código e histórico', async({page})=>{
 await page.setViewportSize({width:320,height:740});
 for(const [n,fields,result] of [[113,{qty:14},'14 un.'],[128,{qty:12},'12 un.'],[691,{cause:'Rolamento',job:'Troca',duration:30,cost:120},'30 min'],[737,{cause:'Falha',job:'Revisão',duration:18,cost:45},'18 min'],[879,{mass:4},'4 kg']]){
  await page.goto(origin+'/studio/casos/'+n+'/');
  await page.getByRole('link',{name:'Abrir demonstração'}).click();
  await page.fill('#code','SAME');await expect(page.locator('#historyList p')).toHaveCount(0);
  for(const [k,v] of Object.entries(fields))await page.fill('#'+k,String(v));
  await page.fill('#ref','L1');await page.click('#save');await page.reload();await page.fill('#code','SAME');
  await expect(page.locator('#summary')).toContainText(result);
  const download=page.waitForEvent('download');await page.click('#export');
  const data=JSON.parse(readFileSync(await (await download).path(),'utf8'));
  expect(data.events.map(x=>x.ref)).toEqual(['L1']);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 }
});

test('Diário · conciliação, perdas, reparos e giro',async({page})=>{
 await page.setViewportSize({width:320,height:740});
 for(const n of ['047','056','057','078']){
  await page.goto(origin+'/studio/apps/'+n+'/');
  await page.locator('a[href="/studio/oficina/diario/"]').click();
  await expect(page.locator('#inventory')).toBeVisible();
 }
 const move=async(action,qty)=>{
  await page.selectOption('#action',action);await page.fill('#qty',String(qty));await page.fill('#ref','OP-01');await page.click('#save')
 };
 await page.fill('#code','A');await move('Entrada',20);await move('Enviar para reparo',6);
 await move('Retorno de reparo',7);await expect(page.locator('#feedback')).toContainText('superior');
 await move('Retorno de reparo',2);await move('Perda',3);await move('Saída',4);
 await move('Perda',10);await expect(page.locator('#feedback')).toContainText('insuficiente');
 await move('Contagem física',0);
 await page.selectOption('#mode','minimum');await page.fill('#threshold','9');await page.fill('#ref','M');await page.click('#save');
 await page.reload();await page.fill('#code','A');
 await expect(page.locator('#items')).toContainText('disponível 9 · em reparo 4 · perdas 3');
 await expect(page.locator('#items')).toContainText('repor · última diferença -9');
 await page.fill('#code','B');await move('Entrada',2);await page.check('#attention');
 await expect(page.locator('#items button')).toHaveCount(1);await page.locator('#items button').click();
 const pending=page.waitForEvent('download');await page.click('#export');
 const data=JSON.parse(readFileSync(await (await pending).path(),'utf8'));
 expect(data.events.length).toBe(6);expect(data.inventory).toMatchObject({code:'A',available:9,repair:4,losses:3,issued30d:4,minimum:9,reorder:true});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
});

test('Studio W87: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/092/');
await expect(page.locator('#summary')).toContainText('3 ordens · 5 aceitos · 4 rejeitados');
await expect(page.locator('#counts')).toContainText('U1 / C1 · saldo 2 · contagem 1 · diferença -1');
await expect(page.locator('#counts')).toContainText('U2 / C1 · saldo 5 · contagem 6 · diferença 1');
await page.goto(origin+'/studio/apps/876/');
await expect(page.locator('h1')).toContainText('Identificação e trilha fictícia');
await expect(page.locator('#coverage')).toContainText('1/4');
await expect(page.locator('#ambiguous')).toContainText('1');
await page.goto(origin+'/studio/apps/1496/');
await expect(page.locator('h1')).toContainText('Trilhas de pedidos fictícios');
await expect(page.locator('#summary')).toContainText('5 pedidos fictícios');
});

test('Studio W88: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/093/');
await expect(page.locator('#summary')).toContainText('3 de 3 códigos · 3 aceitos · 2 rejeitados');
await expect(page.locator('#rows')).toContainText('Distância aritmética à meta: 7');
await page.locator('#query').fill('alfa'); await page.locator('#queryForm button').click(); await expect(page.locator('#summary')).toContainText('1 de 3 códigos');
await page.goto(origin+'/studio/apps/877/');
await expect(page.locator('h1')).toContainText('Séries de contagens fictícias');
await expect(page.locator('#coverage')).toContainText('6/10');
await expect(page.locator('#missing')).toContainText('4');
await page.goto(origin+'/studio/apps/1495/');
await expect(page.locator('h1')).toContainText('Matriz de declarações');
await expect(page.locator('#summary')).toContainText('2 de 6 células');
});
test('Studio · envelope sintético local v1 e rejeição de metadados contraditórios', async ({page})=>{
 await page.setViewportSize({width:360,height:800});
 await page.goto(origin+'/studio/');
 await page.locator('#studioCatalog details summary').click();
 const good={schema:'vertice-studio-export/v1',demandId:13753,order:93,synthetic:true,decisionAuthorized:false,inputs:{},result:{total:4}};
 const file=page.locator('#studioExportFile');
 const write=async v=>file.setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(v))});
 await write(good);
 await expect(page.locator('#studioExportStatus')).toContainText('#13753 · ordem 093 · 1 campos');
 await expect(page.locator('#studioExportStatus')).toContainText('conteúdo não autenticado');
 await write({...good,order:94});
 await expect(page.locator('#studioExportStatus')).toContainText('Rejeitado: ID/ordem');
 await write({...good,decisionAuthorized:true});
 await expect(page.locator('#studioExportStatus')).toContainText('Rejeitado: Somente');
 await page.locator('#studioExportClear').click();
 await expect(page.locator('#studioExportStatus')).toHaveText('Nenhum arquivo selecionado.');
});

test('Studio W89: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/094/');
await expect(page.locator('#summary')).toContainText('3 ordens · 5 aceitos · 4 rejeitados');
await page.locator('#query').fill('OP2'); await page.locator('#queryForm button').click();
await expect(page.locator('#filterSummary')).toContainText('0 de 3 pares · 1 de 9 pendências');
await page.goto(origin+'/studio/apps/878/');
await expect(page.locator('h1')).toContainText('Transições documentais fictícias');
await expect(page.locator('#coverage')).toContainText('4/8');
await expect(page.locator('#different')).toContainText('1');
await page.goto(origin+'/studio/apps/1494/');
await expect(page.locator('h1')).toContainText('Planejador de dependências');
await expect(page.locator('#summary')).toContainText('1 de 4 tarefas');
});

test('Studio W90: dois protótipos sintéticos, preservado o terceiro da Astra', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/095/');
await expect(page.locator('#summary')).toContainText('3 códigos · 3 estados aceitos · 1 estados rejeitados');
await expect(page.locator('#result')).toContainText('Último estado documental: Não especificado');
await page.locator('#query').fill('C010'); await page.locator('#queryForm button').click(); await expect(page.locator('#result')).toContainText('C010');
await page.goto(origin+'/studio/apps/1493/');
await expect(page.locator('h1')).toContainText('Classificador de tokens');
await expect(page.locator('#coverage')).toContainText('3 / 6 tokens');
});

test('Studio W91: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/096/');
await expect(page.locator('#summary')).toContainText('2 aceitas · 5 rejeitadas · 4 lacunas');
await expect(page.locator('#rows')).toContainText('Choque de professor');
await expect(page.locator('#rows')).toContainText('Choque de turma');
await page.goto(origin+'/studio/apps/880/');
await expect(page.locator('h1')).toContainText('Conferência documental revisável');
await expect(page.locator('#coverage')).toContainText('2/4');
await expect(page.locator('#rejected')).toContainText('4');
await page.goto(origin+'/studio/apps/1492/');
await expect(page.locator('h1')).toContainText('Trilha de revisões');
await expect(page.locator('#summary')).toContainText('1 de 4 marcadores');
});

test('Studio W92: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/097/');
await expect(page.locator('#summary')).toContainText('2 aceitas · 5 rejeitadas · 4 lacunas');
await expect(page.locator('#rows')).toContainText('Conflito sala/período');
await page.locator('#roomFilter').selectOption('S1'); await expect(page.locator('#filterSummary')).toContainText('2 de 6 posições documentais');
await page.goto(origin+'/studio/apps/881/');
await expect(page.locator('h1')).toContainText('Conciliação de saldos fictícios');
await expect(page.locator('#consumptionAbs')).toContainText('5');
await expect(page.locator('#closingAbs')).toContainText('4');
await page.goto(origin+'/studio/apps/1491/');
await expect(page.locator('h1')).toContainText('Tabuleiro de oficina fictícia');
await expect(page.locator('#summary')).toContainText('tarefas do projeto marcadas');
});

test('Studio W93: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/098/');
await expect(page.locator('#summary')).toContainText('3 códigos · 3 lacunas/divergências documentais');
await page.locator('#query').fill('C01'); await page.locator('#mode').selectOption('EXACT'); await page.locator('#queryForm button').click();
await expect(page.locator('#result')).toContainText('diferença 3');
await page.goto(origin+'/studio/apps/882/');
await expect(page.locator('h1')).toContainText('Conciliação de planilhas fictícias');
await expect(page.locator('#conflict')).toContainText('1');
await expect(page.locator('#selected')).toContainText('1');
await page.goto(origin+'/studio/apps/1490/');
await expect(page.locator('h1')).toContainText('Ateliê de cartazes');
await expect(page.locator('#previewTitle')).toContainText('Ideias em movimento');
});

test('Studio W94: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/099/');
await expect(page.locator('#summary')).toContainText('4 de 4 perfis fictícios');
await page.locator('#serviceFilter').selectOption('SERV-A'); await page.locator('#regionFilter').selectOption('Z2'); await page.locator('#filterForm button').click();
await expect(page.locator('#summary')).toContainText('1 de 4 perfis fictícios');
await page.goto(origin+'/studio/apps/883/');
await expect(page.locator('h1')).toContainText('Referências documentais ordinais');
await expect(page.locator('#matched')).toContainText('4/8');
await expect(page.locator('#alerts')).toContainText('3');
await page.goto(origin+'/studio/apps/1489/');
await expect(page.locator('h1')).toContainText('Sequência declarada');
await expect(page.locator('#starts')).toContainText('2');
});

test('Studio W95: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/100/');
await expect(page.locator('#summary')).toContainText('4 documentos/versões · 1 reenvio(s)');
await page.locator('#statusFilter').selectOption('MISSING_REFERENCE');
await expect(page.locator('#filterSummary')).toContainText('1 de 4 pares exibidos');
await page.goto(origin+'/studio/apps/884/');
await expect(page.locator('h1')).toContainText('Pares de índices fictícios');
await expect(page.locator('#coverage')).toContainText('5/7');
await expect(page.locator('#association')).toContainText('0');
await page.goto(origin+'/studio/apps/1488/');
await expect(page.locator('h1')).toContainText('Rótulos e trilhas digitais');
await expect(page.locator('#matches')).toContainText('3');
});

test('Studio W96: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/101/');
await expect(page.locator('#summary')).toContainText('4 documentos/versões · 1 reenvio(s)');
await page.locator('#query').fill('A'); await page.locator('#queryForm button').click();
await expect(page.locator('#filterSummary')).toContainText('1 de 4 pares exibidos');
await page.goto(origin+'/studio/apps/885/');
await expect(page.locator('h1')).toContainText('Entradas e saídas abstratas');
await expect(page.locator('#coverage')).toContainText('2/4');
await expect(page.locator('#recordCoverage')).toContainText('5/6');
await page.goto(origin+'/studio/apps/1487/');
await expect(page.locator('h1')).toContainText('Ateliê de identidades');
await expect(page.locator('#previewTitle')).toContainText('Forma & Ideia');
});

test('Studio W97: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/102/');
await expect(page.locator('#summary')).toContainText('3 ordens · 6 aceitos · 4 rejeitados');
await expect(page.locator('#counts')).toContainText('U1 / C1 · endereço A1 · saldo 4');
await page.locator('#query').fill('A1'); await page.locator('#queryForm button').click(); await expect(page.locator('#filterSummary')).toContainText('2 de 3 pares exibidos');
await page.goto(origin+'/studio/apps/886/');
await expect(page.locator('h1')).toContainText('Pares por versão de referência');
await expect(page.locator('#coverage')).toContainText('4/8');
await expect(page.locator('#paired')).toContainText('6/8');
await page.goto(origin+'/studio/apps/1486/');
await expect(page.locator('h1')).toContainText('Integridade de texto');
await expect(page.locator('#comparison')).toContainText('Correspondência');
});

test('Studio W98: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/103/');
await expect(page.locator('#summary')).toContainText('3 de 3 códigos · 4 aceitos · 2 rejeitados'); await page.setViewportSize({width:360,height:800}); await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.locator('#query').fill('U2 A1'); await page.locator('#queryForm button').click(); await expect(page.locator('#summary')).toContainText('1 de 3 códigos');
await page.locator('#tab2').click(); await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360); await page.locator('#tab1').click();
await page.goto(origin+'/studio/apps/887/');
await expect(page.locator('h1')).toContainText('Séries A/B/Y fictícias');
await expect(page.locator('#coverage')).toContainText('3/6');
await expect(page.locator('#ay')).toContainText('4/6');
await page.goto(origin+'/studio/apps/1485/');
await expect(page.locator('h1')).toContainText('Intervalos ordinais');
await expect(page.locator('#completeDelta')).toContainText('-3,5');
});

test('Studio W99: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/104/');
await expect(page.locator('#summary')).toContainText('3 aceitos · 3 rejeitados');
await expect(page.locator('#aliases')).toContainText('A1 / I1');
await page.locator('#query').fill('A1'); await page.locator('#queryForm button').click(); await expect(page.locator('#summary')).toContainText('1 pares exibidos');
await page.goto(origin+'/studio/apps/888/');
await expect(page.locator('h1')).toContainText('Trilha de rótulos documentais');
await expect(page.locator('#coverage')).toContainText('3/6');
await expect(page.locator('#conflict')).toContainText('1');
await page.goto(origin+'/studio/apps/1484/');
await expect(page.locator('h1')).toContainText('Prancheta de vestuário');
await expect(page.locator('#previewTitle')).toContainText('Arco');
});
test('Studio · bridge de estoque mantém lacunas e não agrega cenários', async ({page})=>{
 await page.setViewportSize({width:360,height:800});await page.goto(origin+'/studio/');await page.locator('#studioCatalog details summary').click();
 const good={schema:'vertice-studio-export/v1',demandId:12488,order:94,synthetic:true,decisionAuthorized:false,inputs:{},result:{synthetic:true,decisionAuthorized:false,rows:[{unit:'U1',code:'C1',ledgerBalance:2,counted:1,delta:-1},{unit:'U1',code:'C2',ledgerBalance:0,counted:null,delta:null}]}};
 const f=page.locator('#studioExportFile'),put=v=>f.setInputFiles({name:'estoque.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(v))});
 await put(good);await expect(page.locator('#studioExportStatus')).toContainText('2 linhas, 1 contagens declaradas, 1 lacunas');
 const bad=structuredClone(good);bad.result.rows[1].delta=0;await put(bad);await expect(page.locator('#studioExportStatus')).toContainText('Normalização de estoque indisponível');
});

test('Studio W100: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/105/');
await expect(page.locator('#summary')).toContainText('6 tokens aceitos · 4 rejeitados · 2 de 2 grupos');
await expect(page.locator('#batches')).toContainText('G1 / 1 · T1, T2, T3');
await page.locator('#query').fill('G2'); await page.locator('#queryForm button').click(); await expect(page.locator('#summary')).toContainText('1 de 2 grupos');
await page.goto(origin+'/studio/apps/889/');
await expect(page.locator('h1')).toContainText('Alternativas de índices fictícios');
await expect(page.locator('#coverage')).toContainText('4/5');
await expect(page.locator('#ties')).toContainText('O-1, O-4');
await page.goto(origin+'/studio/apps/1483/');
await expect(page.locator('h1')).toContainText('Balanço ordinal');
await expect(page.locator('#comparison')).toContainText('Saldo final: Indeterminado');
});

test('Studio W101: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/106/');
await expect(page.locator('#summary')).toContainText('3 de 3 pares · 4 pendência(s)');
await expect(page.locator('#rows')).toContainText('Saldo 8 · contagem 6 · diferença -2');
await page.locator('#query').fill('U1 L2'); await page.locator('#queryForm button').click(); await expect(page.locator('#summary')).toContainText('1 de 3 pares');
await page.goto(origin+'/studio/apps/890/');
await expect(page.locator('h1')).toContainText('Trilha de referências e rótulos');
await expect(page.locator('#coverage')).toContainText('5/8');
await expect(page.locator('#conflict')).toContainText('1');
await page.goto(origin+'/studio/apps/1482/');
await expect(page.locator('h1')).toContainText('Trilha de leituras textuais');
await expect(page.locator('#declared')).toContainText('4');
});

test('Studio W102: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/107/');
await expect(page.locator('#units')).toContainText('U1');
await expect(page.locator('#picks')).toContainText('P1 · U1 / I1 / L1');
await page.locator('#query').fill('P1'); await page.locator('#queryForm button').click(); await expect(page.locator('#picks')).toContainText('P1 · U1 / I1 / L1');
await page.goto(origin+'/studio/apps/891/');
await expect(page.locator('h1')).toContainText('Matriz de oportunidades fictícias');
await expect(page.locator('#pairCoverage')).toContainText('6/10');
await expect(page.locator('#pairRelation')).toContainText('Compromisso');
await page.goto(origin+'/studio/apps/1481/');
await expect(page.locator('h1')).toContainText('Índice de referências');
await expect(page.locator('#declared')).toContainText('3');
});

test('Studio W103: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/108/');
await expect(page.locator('#summary')).toContainText('3 de 3 códigos · 3 aceitos · 2 rejeitados');
await expect(page.locator('#rows')).toContainText('alias aberto A2 · diferença ordinal 4');
await page.locator('#query').fill('A2'); await page.locator('#queryForm button').click(); await expect(page.locator('#summary')).toContainText('1 de 3 códigos');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/892/');
await expect(page.locator('h1')).toContainText('Busca de metadados fictícios');
await expect(page.locator('#querySummary')).toContainText('1 previstos / 1 registros observados encontrados');
await expect(page.locator('#pairs')).toContainText('1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1480/');
await expect(page.locator('h1')).toContainText('Fluxos textuais fictícios');
await expect(page.locator('#totalKnown')).toContainText('13');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W104: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/109/');
await expect(page.locator('#summary')).toContainText('5 de 5 registros · 4 pendências · 2 reenvios');
await page.locator('#tab2').click(); await page.locator('#csv').fill('id,ordinal,value,reference\nN6,6,4,F6'); await page.locator('#importForm button').click();
await expect(page.locator('#importError')).toContainText('1 registro(s) aceito(s) na importação documental');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/893/');
await expect(page.locator('h1')).toContainText('Matriz documental de opções');
await expect(page.locator('#cellCoverage')).toContainText('3/9');
await expect(page.locator('#cellCoverage')).toContainText('0 critérios');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1479/');
await expect(page.locator('h1')).toContainText('Estatística de grupos abstratos');
await expect(page.locator('#groups')).toContainText('R5');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W105: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/110/');
await expect(page.locator('#summary')).toContainText('4 documentos/versões · 1 reenvio(s)');
await page.locator('#revisionFilter').fill('2'); await page.locator('#revisionFilterForm button').click();
await expect(page.locator('#filterSummary')).toContainText('1 de 4 pares exibidos');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/894/');
await expect(page.locator('h1')).toContainText('Jogo de símbolos fictícios');
await expect(page.locator('#progress')).toContainText('0/9');
await expect(page.locator('#points')).toContainText('0');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1478/');
await expect(page.locator('h1')).toContainText('Calculadora de índices');
await expect(page.locator('#result')).toContainText('50');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W106: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/111/');
await expect(page.locator('#summary')).toContainText('2 usos aceitos · 3 rejeitados');
await expect(page.locator('#bookingSummary')).toContainText('2 reservas aceitas');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/895/');
await expect(page.locator('h1')).toContainText('Comparador de cenários fictícios');
await expect(page.locator('#scenarioSummary')).toContainText('Base 4/5 completas');
await expect(page.locator('#pairCoverage')).toContainText('6/10');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1477/');
await expect(page.locator('h1')).toContainText('Triângulo de estados');
await expect(page.locator('#graphs')).toContainText('indeterminados 2');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W107: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/112/');
await expect(page.locator('#summary')).toContainText('6 registros aceitos · 2 rejeitados');
await expect(page.locator('#orders')).toContainText('Pendente');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/896/');
await expect(page.locator('h1')).toContainText('Catálogo documental por categoria');
await expect(page.locator('#categoryGroups')).toContainText('A · 1/2');
await expect(page.locator('#categoryGroups')).toContainText('Versão 3');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1476/');
await expect(page.locator('h1')).toContainText('Mudança de estados fictícia');
await expect(page.locator('#blocked')).toContainText('3');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W108: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/114/');
await expect(page.locator('#summary')).toContainText('2 aceitos · 4 rejeitados');
await expect(page.locator('#history')).toContainText('Lacuna');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/897/');
await expect(page.locator('h1')).toContainText('Matriz de rótulos documentais');
await expect(page.locator('#coverage')).toContainText('3/6');
await expect(page.locator('#ordinalMatrix')).toContainText('Ordinal 2 · 2/2');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1475/');
await expect(page.locator('h1')).toContainText('Jogo das referências');
await expect(page.locator('#points')).toContainText('0/6');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W109: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/115/');
await expect(page.locator('#summary')).toContainText('10 eventos aceitos · 2 rejeitados');
await expect(page.locator('#waiting')).toContainText('Q4');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/898/');
await expect(page.locator('h1')).toContainText('Referências documentais revisáveis');
await expect(page.locator('#coverage')).toContainText('1/4');
await expect(page.locator('#rejected')).toContainText('3');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1474/');
await expect(page.locator('h1')).toContainText('Quadro de avisos fictícios');
await expect(page.locator('#visibleCount')).toContainText('1 aviso');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W110: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/116/');
await expect(page.locator('#summary')).toContainText('4 documentos/versões');
await expect(page.locator('#filterSummary')).toContainText('3 de 4 pares exibidos');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/899/');
await expect(page.locator('h1')).toContainText('Índices documentais de alternativas');
await expect(page.locator('#indexOptions')).toContainText('Presença 3/3 · informação 2/3 · cobertura 1/3');
await expect(page.locator('#cellCoverage')).toContainText('3/9');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1473/');
await expect(page.locator('h1')).toContainText('Cartões e capacidade');
await expect(page.locator('#regions')).toContainText('Região X · 0/2');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W111: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/117/');
await expect(page.locator('#summary')).toContainText('3 de 3 pares');
await expect(page.locator('#movementSummary')).toContainText('3 movimentos aceitos · 2 rejeitados');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/900/');
await expect(page.locator('h1')).toContainText('Categorias documentais A/B');
await expect(page.locator('#coverage')).toContainText('1/5');
await expect(page.locator('#cross')).toContainText('indeterminada: 3');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1472/');
await expect(page.locator('h1')).toContainText('Unidades e cartões simbólicos');
await expect(page.locator('#connected')).toContainText('3');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W112: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/118/');
await expect(page.locator('#summary')).toContainText('8 documentos · 1 coincidências');
await expect(page.locator('#requests')).toContainText('Código ambíguo');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/901/');
await expect(page.locator('h1')).toContainText('Alternativas e índices hipotéticos');
await expect(page.locator('#cellCoverage')).toContainText('3/9');
await expect(page.locator('#indexCoverage')).toContainText('1/3');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1471/');
await expect(page.locator('h1')).toContainText('Conceitos visuais fictícios');
await expect(page.locator('#unreviewed')).toContainText('3');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W113: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/119/');
await expect(page.locator('#summary')).toContainText('6 pares documentais · 4 pendências');
await expect(page.locator('#pending')).toContainText('Conflito documental');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/902/');
await expect(page.locator('h1')).toContainText('Durações e contagens abstratas');
await expect(page.locator('#medianDuration')).toContainText('8');
await expect(page.locator('#paired')).toContainText('4/6');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1470/');
await expect(page.locator('h1')).toContainText('Storyboard genérico');
await expect(page.locator('#previewTitle')).toContainText('Ideias em sequência');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W114: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/120/');
await expect(page.locator('#addressSummary')).toContainText('3 de 3 chaves · 2 endereços declarados');
await expect(page.locator('#movementSummary')).toContainText('3 movimentos aceitos · 2 rejeitados');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/903/');
await expect(page.locator('h1')).toContainText('Comparação de cobertura comum');
await expect(page.locator('#cellCoverage')).toContainText('3/9');
await expect(page.locator('#pairSummary')).toContainText('1/3 coincidentes em ambas');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1469/');
await expect(page.locator('h1')).toContainText('Jogo de cartões documentais');
await expect(page.locator('#points')).toContainText('0/6');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W115: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/121/');
await expect(page.locator('#summary')).toContainText('3 códigos');
await expect(page.locator('#aliasSummary')).toContainText('Código canônico');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/904/');
await expect(page.locator('h1')).toContainText('Conflitos de versões e referências');
await expect(page.locator('#pairs')).toContainText('1');
await expect(page.locator('#conflictSummary')).toContainText('Somente versão');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1468/');
await expect(page.locator('h1')).toContainText('Jogo de microconceitos');
await expect(page.locator('#topic')).toContainText('Conjunção AND');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
test('Studio · bridge v2 preserva lotes distintos e saldo desconhecido', async ({page})=>{
 await page.setViewportSize({width:360,height:800});await page.goto(origin+'/studio/');await page.locator('#studioCatalog details summary').click();
 const v={schema:'vertice-studio-export/v1',demandId:12829,order:106,synthetic:true,decisionAuthorized:false,inputs:{},result:{synthetic:true,decisionAuthorized:false,rows:[{unit:'U1',id:'I1',lot:'L1',declaredBalance:4,counted:3,delta:-1},{unit:'U1',id:'I1',lot:'L2',declaredBalance:null,counted:0,delta:null}]}};
 const f=page.locator('#studioExportFile');const put=x=>f.setInputFiles({name:'lote.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(x))});
 await put(v);await expect(page.locator('#studioExportStatus')).toContainText('2 linhas, 2 contagens declaradas, 0 lacunas');
 await expect(page.locator('#studioExportStatus')).toContainText('lacunas de saldo: 1');
 const bad=structuredClone(v);bad.result.rows[1].delta=0;await put(bad);await expect(page.locator('#studioExportStatus')).toContainText('Normalização de estoque indisponível');
});

test('Studio W116: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/122/');
await expect(page.locator('#summary')).toContainText('4 documentos · 2 pendências');
await expect(page.locator('#delta')).toContainText('Lacuna');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/905/');
await expect(page.locator('h1')).toContainText('Séries A/B e diferenças pareadas');
await expect(page.locator('#paired')).toContainText('4/6');
await expect(page.locator('#compare')).toContainText('-3.5');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1467/');
await expect(page.locator('h1')).toContainText('Memórias e culturas afro-brasileiras');
await expect(page.locator('#title')).toContainText('Palmares');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W117: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/123/');
await expect(page.locator('#summary')).toContainText('9 pares · 3 revisões posteriores ao corte 4');
await expect(page.locator('#history')).toContainText('Posterior ao corte');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/906/');
await expect(page.locator('h1')).toContainText('Inventário de evidências documentais');
await expect(page.locator('#coverage')).toContainText('1/5');
await expect(page.locator('#fieldCoverage')).toContainText('ambas 2/5');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1466/');
await expect(page.locator('h1')).toContainText('Fila de tokens abstratos');
await expect(page.locator('#comparison')).toContainText('recusados conhecidos: 4');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W118: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/124/');
await expect(page.locator('#summary')).toContainText('5 linhas · 2 coincidências documentais · 3 pendências');
await expect(page.locator('#orders')).toContainText('sem liberação');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/907/');
await expect(page.locator('h1')).toContainText('Diferenças pareadas por grupo');
await expect(page.locator('#paired')).toContainText('4/6');
await expect(page.locator('#byGroup')).toContainText('IQR 7');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1465/');
await expect(page.locator('h1')).toContainText('Listas simbólicas por grupo');
await expect(page.locator('#items')).toContainText('Ordinal menor');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W119: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/125/');
await expect(page.locator('#summary')).toContainText('4 códigos · 1 declarados · 1 incertos · 2 desconhecidos');
await expect(page.locator('#board')).toContainText('I2 ?');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/908/');
await expect(page.locator('h1')).toContainText('Mapa de cobertura documental');
await expect(page.locator('#anyCoverage')).toContainText('Pelo menos uma: 2/3');
await expect(page.locator('#cellCoverage')).toContainText('3/9');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1464/');
await expect(page.locator('h1')).toContainText('Necessidades simbólicas');
await expect(page.locator('#shortage')).toContainText('5');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W120: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/126/');
await expect(page.locator('#categorySummary')).toContainText('3 de 3 chaves exibidas');
await expect(page.locator('#categorySummaries')).toContainText('saldo conhecido 13');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/909/');
await expect(page.locator('h1')).toContainText('Cobertura documental e índices cruzados');
await expect(page.locator('#jointCoverage')).toContainText('0/3');
await expect(page.locator('#indexCoverage')).toContainText('1/3');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1463/');
await expect(page.locator('h1')).toContainText('Trio de peças fictícias');
await expect(page.locator('#previewTitle')).toContainText('Conexões imaginadas');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
test('Studio · bridge estatístico recalcula e rejeita resultado divergente', async ({page})=>{
 await page.setViewportSize({width:360,height:800});await page.goto(origin+'/studio/');await page.locator('#studioCatalog details summary').click();
 const empty={known:0,missing:0,median:null,p90:null,min:null,max:null,range:null,q25:null,q75:null,iqr:null};
 const good={schema:'vertice-studio-export/v1',demandId:12193,order:905,synthetic:true,decisionAuthorized:false,inputs:[],result:{total:0,duplicates:0,a:empty,b:empty,pairedCoverage:{numerator:0,denominator:0},pairedDifference:empty,comparison:{medianBMinusA:null,iqrBMinusA:null},records:[],assessment:'not-assessed'}};
 const f=page.locator('#studioExportFile'),put=v=>f.setInputFiles({name:'stats.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(v))});
 await put(good);await expect(page.locator('#studioExportStatus')).toContainText('Estatística sintética recalculada: 0/0 pares completos');
 const bad=structuredClone(good);bad.result.pairedCoverage.numerator=1;await put(bad);await expect(page.locator('#studioExportStatus')).toContainText('Resultado estatístico não reconciliado');
});

test('Studio W121: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/127/');
await expect(page.locator('#summary')).toContainText('4 documentos/versões');
await expect(page.locator('#historySummary')).toContainText('3 de 5 revisões');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/910/');
await expect(page.locator('h1')).toContainText('Busca documental por versão e referência');
await expect(page.locator('#pairs')).toContainText('1');
await expect(page.locator('#queryCoverage')).toContainText('1/1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1462/');
await expect(page.locator('h1')).toContainText('Campanha solidária de tokens');
await expect(page.locator('#groups')).toContainText('Categoria A');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W122: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/129/');
await expect(page.locator('#summary')).toContainText('4 documentos/versões');
await expect(page.locator('#comparison')).toContainText('Metadados diferentes');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/911/');
await expect(page.locator('h1')).toContainText('Dossiês documentais revisáveis');
await expect(page.locator('#coverage')).toContainText('1/4');
await expect(page.locator('#dossiers')).toContainText('1/2 com referência');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1461/');
await expect(page.locator('h1')).toContainText('Comparador de cartões');
await expect(page.locator('#indeterminate')).toContainText('1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W123: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/130/');
await expect(page.locator('#summary')).toContainText('4 documentos/versões');
await expect(page.locator('#comparisonSummary')).toContainText('3 de 3 IDs');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/912/');
await expect(page.locator('h1')).toContainText('Trilha de estudos documentais');
await expect(page.locator('#studyCoverage')).toContainText('1/4');
await expect(page.locator('#rejected')).toContainText('3');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1460/');
await expect(page.locator('h1')).toContainText('Importação de catálogo fictício');
await expect(page.locator('#review')).toContainText('C4 · Conflito');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
test('Studio · bridge documental recalcula ou rejeita divergência', async ({page})=>{
 await page.setViewportSize({width:360,height:800});await page.goto(origin+'/studio/');await page.locator('#studioCatalog details summary').click();
 const good={schema:'vertice-studio-export/v1',demandId:12665,order:100,synthetic:true,physical:false,solvesBrief:false,decisionAuthorized:false,inputs:{documents:[],records:[],versionFilter:'',statusFilter:''},result:{rows:[],summaries:[],totals:{declared:0,missingRecord:0,missingReference:0,conflict:0,duplicates:0},physical:false,decisionAuthorized:false,solvesBrief:false,history:[],synthetic:true,versionFilter:'',visibleRows:[],visibleHistory:[],statusFilter:'',reviewRows:[],reviewCount:0}};
 const file=page.locator('#studioExportFile'),put=x=>file.setInputFiles({name:'docs.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(x))});
 await put(good);await expect(page.locator('#studioExportStatus')).toContainText('Metadados documentais sintéticos: 0 referências declaradas');
 const tampered=structuredClone(good);tampered.result.totals.declared=1;await put(tampered);await expect(page.locator('#studioExportStatus')).toContainText('Resultado documental não reconciliado.');
});

test('Studio W124: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/131/');
await expect(page.locator('#summary')).toContainText('3 de 3 códigos · 3 aceitos · 2 rejeitados');
await expect(page.locator('#gaps')).toContainText('Sem referência');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/913/');
await expect(page.locator('h1')).toContainText('Comparador de trilhas documentais');
await expect(page.locator('#coverage')).toContainText('1/4');
await expect(page.locator('#transitions')).toContainText('Código retirado');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1459/');
await expect(page.locator('h1')).toContainText('Catálogo de códigos textuais');
await expect(page.locator('#indeterminate')).toContainText('1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
test('Studio · inventário #13535 valida aritmética de linhas, não eventos',async ({page})=>{
 await page.setViewportSize({width:360,height:800});await page.goto(origin+'/studio/');await page.locator('#studioCatalog details summary').click();
 const good={schema:'vertice-studio-export/v1',demandId:13535,order:131,synthetic:true,decisionAuthorized:false,inputs:{},result:{synthetic:true,physical:false,integrated:false,decisionAuthorized:false,rows:[{id:'M01',balance:2,entered:4,withdrawn:2,minimum:3,target:5,belowMinimum:true,arithmeticToTarget:3,levelStatus:'BELOW_LIMIT'}],levelTotals:{ZERO:0,BELOW_LIMIT:1,AT_OR_ABOVE_LIMIT:0}}};
 const file=page.locator('#studioExportFile'),put=x=>file.setInputFiles({name:'inventory.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(x))});
 await put(good);await expect(page.locator('#studioExportStatus')).toContainText('1 abaixo do limite');await expect(page.locator('#studioExportStatus')).toContainText('Não reexecuta movimentos');
 const bad=structuredClone(good);bad.result.rows[0].balance=3;await put(bad);await expect(page.locator('#studioExportStatus')).toContainText('Normalização de estoque indisponível');
});

test('Studio W125: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/132/');
await expect(page.locator('#summary')).toContainText('1 livres · 1 ocupados · 3 desconhecidos no cenário');
await expect(page.locator('#rows')).toContainText('Ordinal defasado');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/914/');
await expect(page.locator('h1')).toContainText('Alternativas por versão documental');
await expect(page.locator('#versionGroups')).toContainText('Versão 2 · 1/3');
await expect(page.locator('#cellCoverage')).toContainText('3/9');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1458/');
await expect(page.locator('h1')).toContainText('Cartões documentais e solicitações');
await expect(page.locator('#priorRevision')).toContainText('1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Diário · ferramenta compartilhada entre turnos',async({page})=>{
 await page.setViewportSize({width:320,height:760})
 for(const n of ['020','024','044','045','070','072']){
  await page.goto(origin+'/studio/apps/'+n+'/')
  await page.locator('a[href="/studio/oficina/diario/#custody"]').click()
  await expect(page.locator('#mode')).toHaveValue('custody')
 }
 await page.fill('#code','F01')
 const record=async(action,who,place,ref='L1',due='2099-12-31')=>{
  await page.selectOption('#action',action)
  await page.fill('#holder',who);await page.fill('#place',place);await page.fill('#ref',ref)
  if(['Retirar','Transferir'].includes(action))await page.fill('#due',due)
  await page.click('#save')
 }
 await record('Cadastrar','A','BOX');await record('Cadastrar','B','BOX')
 await record('Retirar','B','CAMPO','L1','2001-01-01')
 await expect(page.locator('#historyList p')).toHaveCount(1)
 await record('Retirar','B','CAMPO');await record('Retirar','C','CAMPO')
 await record('Transferir','C','LINHA','L2');await record('Transferir','B','LINHA')
 await expect(page.locator('#historyList p')).toHaveCount(2)
 await record('Transferir','C','LINHA');await page.reload()
 await page.fill('#searchTool','linha');await page.locator('#tools button').click()
 await expect(page.locator('#code')).toHaveValue('F01')
 await record('Devolver','B','BOX');await expect(page.locator('#historyList p')).toHaveCount(3)
 await record('Devolver','C','BOX');await page.fill('#searchTool','')
 await expect(page.locator('#tools')).toContainText('Disponível')
 const pending=page.waitForEvent('download');await page.click('#export')
 const data=JSON.parse(readFileSync(await (await pending).path(),'utf8'))
 expect(data.events.map(x=>x.action)).toEqual(['Cadastrar','Retirar','Transferir','Devolver'])
 expect(data.events[2].previous).toBe('B')
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})

test('Studio W126: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/133/');
await expect(page.locator('#summary')).toContainText('3 janelas conhecidas · 6 desconhecidas no corte 3');
await expect(page.locator('#zones')).toContainText('Ordinal defasado');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/915/');
await expect(page.locator('h1')).toContainText('Catálogo de amostras documentais sintéticas');
await expect(page.locator('#tagCoverage')).toContainText('2/5 tags coincidentes');
await expect(page.locator('#coverage')).toContainText('1/5');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1457/');
await expect(page.locator('h1')).toContainText('Cobertura de referências cruzadas');
await expect(page.locator('#indeterminate')).toContainText('1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W127: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/134/');
await expect(page.locator('#summary')).toContainText('4 documentos/versões');
await expect(page.locator('#historySummary')).toContainText('3 de 5 revisões');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/916/');
await expect(page.locator('h1')).toContainText('Catálogo de cartões documentais');
await expect(page.locator('#studyCoverage')).toContainText('1/4');
await expect(page.locator('#versions')).toContainText('Versão 2');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1456/');
await expect(page.locator('h1')).toContainText('Playlist de avisos fictícios');
await expect(page.locator('#visible')).toContainText('2 cartão');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W128: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/135/');
await expect(page.locator('#summary')).toContainText('4 documentos/versões');
await expect(page.locator('#historySummary')).toContainText('3 de 5 revisões');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/917/');
await expect(page.locator('h1')).toContainText('Revisão de categorias documentais');
await expect(page.locator('#categoryCoverage')).toContainText('1/4');
await expect(page.locator('#categoryMatrix')).toContainText('A: 1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1455/');
await expect(page.locator('h1')).toContainText('Brief e propostas fictícias');
await expect(page.locator('#previewTitleA')).toContainText('Ideias em foco');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W129: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/136/');
await expect(page.locator('#summary')).toContainText('6 pares documentais');
await expect(page.locator('#occurrenceSummary')).toContainText('3 de 3 ocorrências documentais');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/918/');
await expect(page.locator('h1')).toContainText('Conciliação de registros A/B');
await expect(page.locator('#coverage')).toContainText('2/6');
await expect(page.locator('#mismatch')).toContainText('1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1454/');
await expect(page.locator('h1')).toContainText('Comparação de versões documentais');
await expect(page.locator('#same')).toContainText('1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W130: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/137/');
await expect(page.locator('#summary')).toContainText('4 códigos · 1 desconhecidos · corte 10');
await expect(page.locator('#rows')).toContainText('Acima B');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/919/');
await expect(page.locator('h1')).toContainText('Auditoria de revisões documentais');
await expect(page.locator('#auditSummary')).toContainText('5 eventos encontrados');
await expect(page.locator('#coverage')).toContainText('1/4');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1453/');
await expect(page.locator('h1')).toContainText('Matriz de presença documental');
await expect(page.locator('#missing')).toContainText('2');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W131: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/138/');
await expect(page.locator('#summary')).toContainText('5 eventos aceitos · 1 rejeitados');
await expect(page.locator('#head')).toContainText('C3');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/920/');
await expect(page.locator('h1')).toContainText('Alternativas documentais revisáveis');
await expect(page.locator('#coverage')).toContainText('2/5');
await expect(page.locator('#optionCoverage')).toContainText('2/5');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1452/');
await expect(page.locator('h1')).toContainText('Referências em registros');
await expect(page.locator('#shared')).toContainText('2');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W132: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/139/');
await expect(page.locator('#scanSummary')).toContainText('Código fictício encontrado');
await expect(page.locator('#scanResult')).toContainText('saldo 7 · contagem 6');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/921/');
await expect(page.locator('h1')).toContainText('Consistência de pares documentais');
await expect(page.locator('#splitExpected')).toContainText('0 IDs');
await expect(page.locator('#pairs')).toContainText('1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1451/');
await expect(page.locator('h1')).toContainText('Histórico de metadados');
await expect(page.locator('#missing')).toContainText('3');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W133: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/140/');
await expect(page.locator('#summary')).toContainText('4 documentos/versões');
await expect(page.locator('#comparisonSummary')).toContainText('3 de 3 IDs');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/922/');
await expect(page.locator('h1')).toContainText('Índice reverso de pares documentais');
await expect(page.locator('#lookupSummary')).toContainText('1 IDs previstos');
await expect(page.locator('#pairs')).toContainText('1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1450/');
await expect(page.locator('h1')).toContainText('Laboratório de formulário fictício');
await expect(page.locator('#inconclusive')).toContainText('1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W134: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/141/');
await expect(page.locator('#summary')).toContainText('6 pares documentais · 4 pendências');
await expect(page.locator('#rows')).toContainText('Épsilon');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/923/');
await expect(page.locator('h1')).toContainText('Histórico de referências documentais');
await expect(page.locator('#historySummary')).toContainText('1 apenas históricos');
await expect(page.locator('#coverage')).toContainText('1/4');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1449/');
await expect(page.locator('h1')).toContainText('Comparação de fontes textuais');
await expect(page.locator('#indeterminate')).toContainText('1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W135: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/142/');
await expect(page.locator('#summary')).toContainText('6 pares documentais');
await expect(page.locator('#cutoffSummary')).toContainText('2 revisões posteriores ao corte 5');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/924/');
await expect(page.locator('h1')).toContainText('Alternativas: versões e referências');
await expect(page.locator('#versionCoverage')).toContainText('3/5 ordinais comparáveis');
await expect(page.locator('#coverage')).toContainText('2/5');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1448/');
await expect(page.locator('h1')).toContainText('Séries de fontes fictícias');
await expect(page.locator('#incompatible')).toContainText('1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
test('Studio · inventário #13154 valida projeção textual e preserva limites',async ({page})=>{
 await page.setViewportSize({width:360,height:800});await page.goto(origin+'/studio/');await page.locator('#studioCatalog details summary').click();
 const row={unit:'U1',id:'I1',lot:'L1',declaredBalance:3,counted:1,delta:-2},addr={...row,address:'A1',addressStatus:'DECLARED',declaredAvailability:'POSITIVE'},scan='U1:I1:L1';
 const good={schema:'vertice-studio-export/v1',demandId:13154,order:139,synthetic:true,decisionAuthorized:false,inputs:{scanText:scan},result:{synthetic:true,decisionAuthorized:false,physical:false,releaseAuthorized:false,rows:[row],addressedRows:[addr],countHistory:[],addressHistory:[],movementRows:[{id:'MOVE1',unit:'U2',item:'I1',lot:'L1',toUnit:'U1'}],scanText:scan,scanStatus:'FOUND',selectedCode:addr,selectedHistory:{counts:[],addresses:[],movements:[{id:'MOVE1',unit:'U2',item:'I1',lot:'L1',toUnit:'U1'}]}}};
 const file=page.locator('#studioExportFile'),put=x=>file.setInputFiles({name:'lookup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(x))});
 await put(good);await expect(page.locator('#studioExportStatus')).toContainText('chave declarada localizada, 1 movimentos');await expect(page.locator('#studioExportStatus')).toContainText('Não reexecuta eventos');
 const bad=structuredClone(good);bad.result.selectedHistory.movements=[];await put(bad);await expect(page.locator('#studioExportStatus')).toContainText('Normalização de estoque indisponível');
});

test('Studio W136: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/143/');
await expect(page.locator('#summary')).toContainText('5 eventos aceitos · 1 rejeitados');
await expect(page.locator('#queue')).toContainText('G1 · cabeça C3');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/925/');
await expect(page.locator('h1')).toContainText('Índice documental de hipóteses fictícias');
await expect(page.locator('#hypSummary')).toContainText('1 apenas históricos');
await expect(page.locator('#studyCoverage')).toContainText('1/4');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1447/');
await expect(page.locator('h1')).toContainText('Índice ordinal de fontes');
await expect(page.locator('#indeterminate')).toContainText('4');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W137: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/144/');
await expect(page.locator('#summary')).toContainText('6 pares documentais · 4 pendências');
await expect(page.locator('#categories')).toContainText('X · 3 pares');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/926/');
await expect(page.locator('h1')).toContainText('Sequências de referências documentais');
await expect(page.locator('#runSummary')).toContainText('4 sequências');
await expect(page.locator('#coverage')).toContainText('1/4');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1446/');
await expect(page.locator('h1')).toContainText('Erros de tokens abstratos');
await expect(page.locator('#delta')).toContainText('0,00 p.p.');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W138: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/145/');
await expect(page.locator('#summary')).toContainText('6 pares documentais');
await expect(page.locator('#locations')).toContainText('Rótulo B');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/927/');
await expect(page.locator('h1')).toContainText('Alterações de estudos documentais');
await expect(page.locator('#changes')).toContainText('Ambos alterados');
await expect(page.locator('#studyCoverage')).toContainText('1/4');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1445/');
await expect(page.locator('h1')).toContainText('Trilha de matemática');
await expect(page.locator('#title')).toContainText('Somar');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
test('Studio · bridge documental V2 valida comparação e histórico independentes',async ({page})=>{
 await page.setViewportSize({width:360,height:800});await page.goto(origin+'/studio/');await page.locator('#studioCatalog details summary').click();
 const good={"schema":"vertice-studio-export/v1","demandId":13177,"order":140,"synthetic":true,"decisionAuthorized":false,"physical":false,"solvesBrief":false,"inputs":{"documents":[],"records":[],"versionFilter":"V1","statusFilter":"","query":"","revisionFilter":null,"referenceFilter":"","historyMode":"SELECTED","compareA":"","compareB":"","comparisonFilter":"","comparisonQuery":"","recordQuery":"","recordReferenceMode":"ALL","recordReferenceQuery":"","differenceField":"ALL"},"result":{"rows":[],"summaries":[],"totals":{"declared":0,"missingRecord":0,"missingReference":0,"conflict":0,"duplicates":0},"physical":false,"decisionAuthorized":false,"solvesBrief":false,"history":[],"synthetic":true,"versionFilter":"V1","visibleRows":[],"visibleHistory":[],"statusFilter":"","reviewRows":[],"reviewCount":0,"query":"","searchRows":[],"searchCount":0,"revisionFilter":null,"filteredRows":[],"filteredCount":0,"referenceFilter":"","referenceRows":[],"referenceCount":0,"historyMode":"SELECTED","selectedHistory":[],"displayedHistory":[],"displayedHistoryCount":0,"compareA":"","compareB":"","comparisonRows":[],"comparisonFilter":"","comparisonQuery":"","visibleComparison":[],"visibleComparisonCount":0,"recordQuery":"","recordHistory":[],"recordHistoryCount":0,"recordReferenceMode":"ALL","recordReferenceQuery":"","referenceHistory":[],"referenceHistoryCount":0,"differenceField":"ALL","fieldRows":[],"fieldCount":0}};
 const file=page.locator('#studioExportFile'),put=x=>file.setInputFiles({name:'docs-v2.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(x))});
 await put(good);await expect(page.locator('#studioExportStatus')).toContainText('Comparação filtrada: 0 registros; histórico projetado: 0');
 const bad=structuredClone(good);bad.result.fieldCount=1;await put(bad);await expect(page.locator('#studioExportStatus')).toContainText('Resultado documental não reconciliado.');
});

test('Studio W139: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/146/');
await expect(page.locator('#summary')).toContainText('8 eventos aceitos · 1 rejeitados');
await expect(page.locator('#rows')).toContainText('reaberturas 1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/928/');
await expect(page.locator('h1')).toContainText('Cobertura de estudos por revisão');
await expect(page.locator('#versionCoverage')).toContainText('Histórico: 2/3 ambos');
await expect(page.locator('#studyCoverage')).toContainText('1/4');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1444/');
await expect(page.locator('h1')).toContainText('Arquivo de conceitos geométricos');
await expect(page.locator('#briefGaps')).toContainText('2');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W140: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/147/');
await expect(page.locator('#summary')).toContainText('2 aceitos · 4 rejeitados');
await expect(page.locator('#cardSummary')).toContainText('3 de 3 cartões · 4 estados aceitos');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/929/');
await expect(page.locator('h1')).toContainText('Alternativas e evidências documentais');
await expect(page.locator('#evidenceCoverage')).toContainText('2/5');
await expect(page.locator('#completeMetadata')).toContainText('3/5');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1443/');
await expect(page.locator('h1')).toContainText('Referências entre revisões');
await expect(page.locator('#missing')).toContainText('1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W141: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/148/');
await expect(page.locator('#summary')).toContainText('9 pares · 1 revisões posteriores ao corte 6');
await expect(page.locator('#keySummaries')).toContainText('C1/L1 · 3/3 declarações');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/930/');
await expect(page.locator('h1')).toContainText('Conjuntos de evidências documentais');
await expect(page.locator('#setCoverage')).toContainText('1/5 pares comuns');
await expect(page.locator('#evidenceSets')).toContainText('D-2/E2');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1442/');
await expect(page.locator('h1')).toContainText('Quadros de sequências');
await expect(page.locator('#caption')).toContainText('A sequência começa sem símbolos');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W142: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/149/');
await expect(page.locator('#summary')).toContainText('6 pares documentais · 4 pendências');
await expect(page.locator('#sources')).toContainText('Lacuna · 2 pares');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/931/');
await expect(page.locator('h1')).toContainText('Lacunas e revisões documentais');
await expect(page.locator('#gapSummary')).toContainText('2 lacunas abertas');
await expect(page.locator('#coverage')).toContainText('1/4');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1441/');
await expect(page.locator('h1')).toContainText('Grade de versões textuais');
await expect(page.locator('#indeterminate')).toContainText('4');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W143: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/150/');
await expect(page.locator('#summary')).toContainText('5 IDs · 1 coincidências documentais');
await expect(page.locator('#rows')).toContainText('ID ausente');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/932/');
await expect(page.locator('h1')).toContainText('Consulta de lacunas por revisão');
await expect(page.locator('#snapshotSummary')).toContainText('2/4 referências conhecidas');
await expect(page.locator('#gapSummary')).toContainText('2 lacunas abertas');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1440/');
await expect(page.locator('h1')).toContainText('Catálogo de módulos fictícios');
await expect(page.locator('#eligible')).toContainText('1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W144: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/151/');
await expect(page.locator('#summary')).toContainText('5 IDs · 1 coincidências documentais');
await expect(page.locator('#historySummary')).toContainText('5 de 5 revisões');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/933/');
await expect(page.locator('h1')).toContainText('Alternativas em revisão exata');
await expect(page.locator('#snapshotSummary')).toContainText('2 coincidentes');
await expect(page.locator('#coverage')).toContainText('2/5');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1439/');
await expect(page.locator('h1')).toContainText('Oficina modular de jogos');
await expect(page.locator('#points')).toContainText('0/3');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W145: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/152/');
await expect(page.locator('#summary')).toContainText('2 manifestos · 2 símbolos ausentes');
await expect(page.locator('#events')).toContainText('Ordem divergente');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/934/');
await expect(page.locator('h1')).toContainText('Auditoria documental por fonte e versão');
await expect(page.locator('#sourceAudit')).toContainText('4 aceitos');
await expect(page.locator('#coverage')).toContainText('2/5');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1438/');
await expect(page.locator('h1')).toContainText('Formas e referências');
await expect(page.locator('#missing')).toContainText('7');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W146: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/153/');
await expect(page.locator('#summary')).toContainText('4 documentos/versões');
await expect(page.locator('#historySummary')).toContainText('3 de 5 revisões');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/935/');
await expect(page.locator('h1')).toContainText('Histórico de categorias documentais');
await expect(page.locator('#categoryHistory')).toContainText('D-1');
await expect(page.locator('#categoryCoverage')).toContainText('1/4');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1437/');
await expect(page.locator('h1')).toContainText('Estados documentais e revisão');
await expect(page.locator('#unreviewed')).toContainText('1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W147: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/154/');
await expect(page.locator('#summary')).toContainText('6 pares documentais');
await expect(page.locator('#cutoffSummary')).toContainText('1 revisões textuais posteriores ao corte 3');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/936/');
await expect(page.locator('h1')).toContainText('Categorias em revisão documental exata');
await expect(page.locator('#snapshotSummary')).toContainText('2/4 categorias coincidentes');
await expect(page.locator('#categoryCoverage')).toContainText('1/4');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1436/');
await expect(page.locator('h1')).toContainText('Portfólio geométrico fictício');
await expect(page.locator('#shown')).toContainText('3 cartão');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
test('Studio · métricas fictícias não comparam unidade diferente',async({page})=>{
 await page.setViewportSize({width:360,height:800});await page.goto(origin+'/studio/');await page.locator('#studioCatalog details summary').click();
 const A={id:'R1',source:'A',ordinal:1,metric:'M1',definition:'D1',unit:'U1',value:0},B={...A,id:'R2',source:'B',unit:'U2',value:0};
 const good={schema:'vertice-studio-export/v1',demandId:12851,order:1448,synthetic:true,decisionAuthorized:false,inputs:{records:[A,B],filter:'all'},result:{filter:'all',duplicates:0,rows:[{ordinal:1,metric:'M1',A:{ids:['R1'],definition:'D1',unit:'U1',value:0,status:'declared'},B:{ids:['R2'],definition:'D1',unit:'U2',value:0,status:'declared'},comparison:'incompatible',delta:null}],counts:{comparable:0,incompatible:1,indeterminate:0}}};
 const f=page.locator('#studioExportFile'),put=x=>f.setInputFiles({name:'metric.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(x))});
 await put(good);await expect(page.locator('#studioExportStatus')).toContainText('0 pares comparáveis, 1 incompatíveis, 0 indeterminados');
 const bad=structuredClone(good);bad.result.rows[0].delta=0;await put(bad);await expect(page.locator('#studioExportStatus')).toContainText('Resultado métrico não reconciliado');
});

test('Studio W148: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/155/');
await expect(page.locator('#summary')).toContainText('5 IDs · 1 coincidências documentais');
await expect(page.locator('#historySummary')).toContainText('5 de 5 revisões');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/937/');
await expect(page.locator('h1')).toContainText('Comparação de revisões A/B independentes');
await expect(page.locator('#snapshotSummary')).toContainText('2 coincidentes');
await expect(page.locator('#coverage')).toContainText('2/5');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1435/');
await expect(page.locator('h1')).toContainText('Alternativas documentais fictícias');
await expect(page.locator('#missing')).toContainText('2');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W149: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/156/');
await expect(page.locator('#summary')).toContainText('6 pares documentais · 4 pendências');
await expect(page.locator('#versions')).toContainText('V2 · 1 pares');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/938/');
await expect(page.locator('h1')).toContainText('Catálogo de conceitos e referências');
await expect(page.locator('#conceptSummary')).toContainText('1 apenas históricos');
await expect(page.locator('#studyCoverage')).toContainText('1/4');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1434/');
await expect(page.locator('h1')).toContainText('Catálogo geométrico documental');
await expect(page.locator('#missing')).toContainText('2');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W150: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/157/');
await expect(page.locator('#summary')).toContainText('4 documentos/versões');
await expect(page.locator('#comparisonSummary')).toContainText('3 de 3 IDs');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/939/');
await expect(page.locator('h1')).toContainText('Comparação de lacunas entre revisões');
await expect(page.locator('#deltaSummary')).toContainText('0/4 referências comparáveis');
await expect(page.locator('#gapSummary')).toContainText('2 lacunas abertas');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1433/');
await expect(page.locator('h1')).toContainText('Três razões matemáticas');
await expect(page.locator('#product')).toContainText('0.1875');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W151: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/158/');
await expect(page.locator('#summary')).toContainText('8 eventos aceitos');
await expect(page.locator('#limitTotals')).toContainText('Acima do limite declarado');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/940/');
await expect(page.locator('h1')).toContainText('Conjuntos de referências por revisão');
await expect(page.locator('#setCoverage')).toContainText('2/4 pares comuns');
await expect(page.locator('#coverage')).toContainText('2/5');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1432/');
await expect(page.locator('h1')).toContainText('Cartões de lógica elementar');
await expect(page.locator('#answered')).toContainText('0/3');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W152: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/159/');
await expect(page.locator('#summary')).toContainText('4 frases fictícias');
await expect(page.locator('#rows')).toContainText('Cubo azul');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/941/');
await expect(page.locator('h1')).toContainText('Última declaração versus revisão corrente');
await expect(page.locator('#headSummary')).toContainText('2 últimos rejeitados');
await expect(page.locator('#coverage')).toContainText('1/4');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1431/');
await expect(page.locator('h1')).toContainText('Tokens e ordinais');
await expect(page.locator('#missing')).toContainText('1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W153: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/160/');
await expect(page.locator('#summary')).toContainText('2 cartões ativos');
await expect(page.locator('#history')).toContainText('Choque de intervalo');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/942/');
await expect(page.locator('h1')).toContainText('Catálogo de tentativas e revisões correntes');
await expect(page.locator('#headGroupSummary')).toContainText('1 IDs em ambas');
await expect(page.locator('#headSummary')).toContainText('2 últimos rejeitados');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1430/');
await expect(page.locator('h1')).toContainText('Matriz de categorias documentais');
await expect(page.locator('#missing')).toContainText('3');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W154: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/161/');
await expect(page.locator('#summary')).toContainText('8 eventos aceitos');
await expect(page.locator('#categories')).toContainText('C · 2 cartões');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/943/');
await expect(page.locator('h1')).toContainText('Comparação de categorias entre revisões');
await expect(page.locator('#deltaSummary')).toContainText('0/4 categorias comparáveis');
await expect(page.locator('#categoryCoverage')).toContainText('1/4');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1429/');
await expect(page.locator('h1')).toContainText('Histórico documental por código');
await expect(page.locator('#missing')).toContainText('3');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W155: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/162/');
await expect(page.locator('#summary')).toContainText('6 pares documentais · 4 pendências');
await expect(page.locator('#historySummary')).toContainText('7 de 7 revisões históricas');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/944/');
await expect(page.locator('h1')).toContainText('Comparação de categorias e referências');
await expect(page.locator('#metaCoverage')).toContainText('0/4 referências comparáveis');
await expect(page.locator('#categoryCoverage')).toContainText('1/4');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1428/');
await expect(page.locator('h1')).toContainText('Índice literal de referências');
await expect(page.locator('#missing')).toContainText('1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W156: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/163/');
await expect(page.locator('#summary')).toContainText('4 documentos/versões');
await expect(page.locator('#comparisonSummary')).toContainText('3 de 3 IDs');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/945/');
await expect(page.locator('h1')).toContainText('Auditoria de motivos documentais');
await expect(page.locator('#reasonSummary')).toContainText('4 eventos');
await expect(page.locator('#headSummary')).toContainText('2 últimos rejeitados');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1427/');
await expect(page.locator('h1')).toContainText('Alternativas e categorias fictícias');
await expect(page.locator('#missing')).toContainText('2');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W157: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/164/');
await expect(page.locator('#summary')).toContainText('4 códigos · 2 lacunas');
await expect(page.locator('#totals')).toContainText('Diferença líquida');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/946/');
await expect(page.locator('h1')).toContainText('Trilha de etapas documentais');
await expect(page.locator('#trailSummary')).toContainText('1 transições aceitas');
await expect(page.locator('#studyCoverage')).toContainText('1/4');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1426/');
await expect(page.locator('h1')).toContainText('Códigos e referências documentais');
await expect(page.locator('#missing')).toContainText('2');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W158: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/165/');
await expect(page.locator('#summary')).toContainText('6 pares documentais · 4 pendências');
await expect(page.locator('#historySummary')).toContainText('7 de 7 revisões históricas');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/947/');
await expect(page.locator('h1')).toContainText('Sequências de cartões documentais');
await expect(page.locator('#runSummary')).toContainText('4 sequências');
await expect(page.locator('#studyCoverage')).toContainText('1/4');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1425/');
await expect(page.locator('h1')).toContainText('Comparação de estados documentais');
await expect(page.locator('#missing')).toContainText('3');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W159: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/166/');
await expect(page.locator('#summary')).toContainText('6 pares documentais · 4 pendências');
await expect(page.locator('#sourceVersionSummary')).toContainText('F1 / V2');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/948/');
await expect(page.locator('h1')).toContainText('Consulta de cartões por revisão exata');
await expect(page.locator('#snapshotSummary')).toContainText('2/4 ambos códigos');
await expect(page.locator('#studyCoverage')).toContainText('1/4');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1424/');
await expect(page.locator('h1')).toContainText('Cartões de símbolos e regras');
await expect(page.locator('#answered')).toContainText('0/3');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
test('Studio · apps locais bloqueiam conexões via CSP', async ({page})=>{
 await page.setViewportSize({width:360,height:800});
 for(const n of ['166','948','1424']){
  await page.goto(origin+'/studio/apps/'+n+'/');
  const policy=await page.locator('meta[http-equiv="Content-Security-Policy"]').first().getAttribute('content');
  expect(policy).toContain("connect-src 'none'");
  const blocked=await page.evaluate(async()=>{
   try{await fetch('data:text/plain,vertice-probe');return false}catch{return true}
  });
  expect(blocked).toBe(true);
  await expect(page.locator('h1')).toBeVisible();
 }
});

test('Studio W160: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/167/');
await expect(page.locator('#summary')).toContainText('8 eventos aceitos');
await expect(page.locator('#queueSummary')).toContainText('2 ativos na fila · 1 sem abertura');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/949/');
await expect(page.locator('h1')).toContainText('Coberturas de chaves documentais');
await expect(page.locator('#indexCoverage')).toContainText('Chaves 2/6');
await expect(page.locator('#pairs')).toContainText('1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1423/');
await expect(page.locator('h1')).toContainText('Cartões geométricos e referências');
await expect(page.locator('#partialRecords')).toContainText('2');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W161: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/168/');
await expect(page.locator('#summary')).toContainText('1 visíveis localmente');
await expect(page.locator('#preview')).toContainText('Figura azul no quadro fictício');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/950/');
await expect(page.locator('h1')).toContainText('Conjuntos selecionados e correntes');
await expect(page.locator('#selectedCurrent')).toContainText('B · 2/4 pares comuns');
await expect(page.locator('#coverage')).toContainText('2/5');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1422/');
await expect(page.locator('h1')).toContainText('Cartões de referências textuais');
await expect(page.locator('#declared')).toContainText('3');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W162: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/169/');
await expect(page.locator('#summary')).toContainText('9 pares · 3 revisões posteriores ao corte 4');
await expect(page.locator('#historySummary')).toContainText('7 de 7 revisões históricas');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/951/');
await expect(page.locator('h1')).toContainText('Cobertura documental por versão');
await expect(page.locator('#versionCoverage')).toContainText('Chaves 0/0');
await expect(page.locator('#versionCoverage')).toContainText('estrita 1/4');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1421/');
await expect(page.locator('h1')).toContainText('Janela de versões documentais');
await expect(page.locator('#missing')).toContainText('4');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W163: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/170/');
await expect(page.locator('#summary')).toContainText('1 visíveis localmente');
await expect(page.locator('#categories')).toContainText('A · 0 rascunhos · 1 visíveis');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/952/');
await expect(page.locator('h1')).toContainText('Auditoria de categorias e versões');
await expect(page.locator('#categoryVersions')).toContainText('Sem categoria prevista');
await expect(page.locator('#categoryVersions')).toContainText('1 IDs com par · 0 IDs estritos');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1420/');
await expect(page.locator('h1')).toContainText('Prancheta de ideias abstratas');
await expect(page.locator('#missing')).toContainText('9');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W164: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/171/');
await expect(page.locator('#summary')).toContainText('8 eventos aceitos');
await expect(page.locator('#eventOutcomeSummary')).toContainText('9 eventos exibidos');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/953/');
await expect(page.locator('h1')).toContainText('Perfil de lacunas documentais');
await expect(page.locator('#missingProfiles')).toContainText('1 completos · 1 só ref ausente');
await expect(page.locator('#missingProfiles')).toContainText('1 ambos ausentes');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1419/');
await expect(page.locator('h1')).toContainText('Proveniência de referências textuais');
await expect(page.locator('#records')).toContainText('3');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W165: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/172/');
await expect(page.locator('#summary')).toContainText('8 eventos aceitos');
await expect(page.locator('#report')).toContainText('Total · 4');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/954/');
await expect(page.locator('h1')).toContainText('Relações e lacunas documentais');
await expect(page.locator('#fieldRelations')).toContainText('Coincidentes 2 · diferentes 2');
await expect(page.locator('#fieldRelations')).toContainText('Só versão ausente');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1418/');
await expect(page.locator('h1')).toContainText('Filtros de cobertura documental');
await expect(page.locator('#shown')).toContainText('3');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W166: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/173/');
await expect(page.locator('#summary')).toContainText('6 pares documentais · 4 pendências');
await expect(page.locator('#historySummary')).toContainText('7 de 7 revisões históricas');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/955/');
await expect(page.locator('h1')).toContainText('Localizador de evidências documentais');
await expect(page.locator('#fieldLookupCount')).toContainText('2 registros únicos');
await expect(page.locator('#fieldLookupRows')).toContainText('R4');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1417/');
await expect(page.locator('h1')).toContainText('Três fontes documentais');
await expect(page.locator('#missing')).toContainText('3');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W167: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/174/');
await expect(page.locator('#summary')).toContainText('1 visíveis localmente');
await expect(page.locator('#readSummary')).toContainText('1 marcas de revisão ativa');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/956/');
await expect(page.locator('h1')).toContainText('Cartões: primeira e última revisão');
await expect(page.locator('#bookends')).toContainText('Ref: Removido · estado: Removido');
await expect(page.locator('#bookends')).toContainText('Sem registro');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1416/');
await expect(page.locator('h1')).toContainText('Conjuntos de referências textuais');
await expect(page.locator('#missing')).toContainText('2');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W168: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/175/');
await expect(page.locator('#summary')).toContainText('6 pares documentais · 4 pendências');
await expect(page.locator('#historySummary')).toContainText('7 de 7 revisões históricas');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/957/');
await expect(page.locator('h1')).toContainText('Cartões: histórico entre revisões');
await expect(page.locator('#paths')).toContainText('Ref: 1 mudança(s)');
await expect(page.locator('#paths')).toContainText('0 versões aceitas');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1415/');
await expect(page.locator('h1')).toContainText('Conceitos geométricos por revisão');
await expect(page.locator('#missing')).toContainText('2');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W169: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/176/');
await expect(page.locator('#summary')).toContainText('8 eventos aceitos');
await expect(page.locator('#checklistSummary')).toContainText('3 de 12 referências declaradas');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/958/');
await expect(page.locator('h1')).toContainText('Cartões: mudanças conjuntas');
await expect(page.locator('#jointTotals')).toContainText('1 transições');
await expect(page.locator('#jointTotals')).toContainText('1 ambos');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1414/');
await expect(page.locator('h1')).toContainText('Catálogo de referências documentais');
await expect(page.locator('#records')).toContainText('2');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W170: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/177/');
await expect(page.locator('#checklistSummary')).toContainText('3 de 12 referências declaradas');
await expect(page.locator('#completenessSummary')).toContainText('4 incompletas');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/959/');
await expect(page.locator('h1')).toContainText('Matriz de lacunas entre revisões');
await expect(page.locator('#gapTotals')).toContainText('1 padrões diferentes');
await expect(page.locator('#gapTransitions')).toContainText('Completo → Ambos ausentes');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1413/');
await expect(page.locator('h1')).toContainText('Busca literal na janela documental');
await expect(page.locator('#missing')).toContainText('3');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W171: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/178/');
await expect(page.locator('#summary')).toContainText('9 pares · 3 revisões posteriores ao corte 4');
await expect(page.locator('#historySummary')).toContainText('7 de 7 revisões históricas');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/960/');
await expect(page.locator('h1')).toContainText('Status selecionado e corrente');
await expect(page.locator('#statusComparison')).toContainText('A · 0 status distintos');
await expect(page.locator('#statusComparison')).toContainText('B · 1 status distintos');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1412/');
await expect(page.locator('h1')).toContainText('Motivos de lacunas documentais');
await expect(page.locator('#reasonTransitions')).toContainText('alterados 2');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W172: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/179/');
await expect(page.locator('#summary')).toContainText('9 pares · 3 revisões posteriores ao corte 4');
await expect(page.locator('#historySummary')).toContainText('7 de 7 revisões históricas');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/961/');
await expect(page.locator('h1')).toContainText('Consulta de transições documentais');
await expect(page.locator('#gapLookupCount')).toContainText('1 transições aceitas');
await expect(page.locator('#gapLookupRows')).toContainText('R1 v1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1411/');
await expect(page.locator('h1')).toContainText('Histórico literal de referências');
await expect(page.locator('#missing')).toContainText('4');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W173: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/180/');
await expect(page.locator('#summary')).toContainText('6 pares documentais · 4 pendências');
await expect(page.locator('#historySummary')).toContainText('7 de 7 revisões históricas');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/962/');
await expect(page.locator('h1')).toContainText('Pacote de revisões documentais');
await page.getByRole('button',{name:'Dados',exact:true}).click(); await page.locator('#scenarioCapture').click();
await expect(page.locator('#scenarioMessage')).toContainText('Texto do cenário atual preparado');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1410/');
await expect(page.locator('h1')).toContainText('Histórico de referências por versão');
await expect(page.locator('#missing')).toContainText('5');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W174: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/181/');
await expect(page.locator('#summary')).toContainText('6 pares documentais · 4 pendências');
await expect(page.locator('#historySummary')).toContainText('7 de 7 revisões históricas');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/963/');
await expect(page.locator('h1')).toContainText('Catálogo de códigos e referências');
await expect(page.locator('#codeIndex')).toContainText('SHARED');
await expect(page.locator('#coverage')).toContainText('2/4');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1409/');
await expect(page.locator('h1')).toContainText('Comparações entre revisões adjacentes');
await expect(page.locator('#comparison')).toContainText('indeterminadas 4');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W175: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/182/');
await expect(page.locator('#summary')).toContainText('8 eventos aceitos');
await expect(page.locator('#linkSummary')).toContainText('1 vínculos declarados · 1 sem referência · 1 removidos');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/964/');
await expect(page.locator('h1')).toContainText('Formulário documental com prévia');
await page.getByRole('button',{name:'Registrar',exact:true}).click();
await expect(page.locator('#previewResult')).toContainText('Nenhuma prévia calculada');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1408/');
await expect(page.locator('h1')).toContainText('Dois campos documentais');
await expect(page.locator('#missing')).toContainText('2');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W176: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/183/');
await expect(page.locator('#summary')).toContainText('6 pares documentais');
await expect(page.locator('#levelTotals')).toContainText('MISSING · 3 módulos fictícios');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/965/');
await expect(page.locator('h1')).toContainText('Propostas documentais em lote');
await page.getByRole('button',{name:'Registrar',exact:true}).click();
await expect(page.locator('#batchSummary')).toContainText('Nenhuma proposta em lote');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1407/');
await expect(page.locator('h1')).toContainText('Filtro de motivos documentais');
await expect(page.locator('#shown')).toContainText('3');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W177: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/184/');
await expect(page.locator('#summary')).toContainText('6 pares documentais · 4 pendências');
await expect(page.locator('#objectSummaries')).toContainText('OBJ-A · 3 pares');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/966/');
await expect(page.locator('h1')).toContainText('Evidências selecionadas e correntes');
await expect(page.locator('#evidenceComparison')).toContainText('B · 0 códigos diferentes sob mesmo status');
await expect(page.locator('#evidenceComparison')).toContainText('D-2 · Códigos diferentes');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1406/');
await expect(page.locator('h1')).toContainText('Lacunas versionadas A/B');
await expect(page.locator('#bothMissing')).toContainText('1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W178: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/185/');
await expect(page.locator('#summary')).toContainText('6 pares documentais · 4 pendências');
await expect(page.locator('#historySummary')).toContainText('7 de 7 revisões históricas');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/967/');
await expect(page.locator('h1')).toContainText('Pacote de documentos A/B');
await page.getByRole('button',{name:'Dados',exact:true}).click(); await page.locator('#capturePackage').click();
await expect(page.locator('#packageMessage')).toContainText('Texto do cenário atual preparado');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1405/');
await expect(page.locator('h1')).toContainText('Referências versionadas A/B');
await expect(page.locator('#literalComparison')).toContainText('diferentes 1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W179: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/186/');
await expect(page.locator('#historySummary')).toContainText('7 de 7 revisões históricas');
await expect(page.locator('#historySelectionStats')).toContainText('IDs distintos');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/968/');
await expect(page.locator('h1')).toContainText('Roteiro de tópicos fictícios');
await expect(page.locator('#routeSummary')).toContainText('4 tópicos no roteiro');
await expect(page.locator('#routeRows')).toContainText('T-4 · selecionado');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1404/');
await expect(page.locator('h1')).toContainText('Rascunho documental e captura');
await expect(page.locator('#acceptedDiff')).toContainText('Sem captura');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W180: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/187/');
await expect(page.locator('#summary')).toContainText('3 cartões · 4 eventos aceitos');
await expect(page.locator('#outcomes')).toContainText('Estados não adjacentes');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/969/');
await expect(page.locator('h1')).toContainText('Conciliação de dois pacotes documentais');
await page.getByRole('button',{name:'Dados',exact:true}).click(); await page.locator('#capturePackage').click(); await page.locator('#comparePackage').click();
await expect(page.locator('#packageCompareSummary')).toContainText('10 registros iguais · 0 diferentes');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1403/');
await expect(page.locator('h1')).toContainText('Capturas documentais A/B');
await expect(page.locator('#versions')).toContainText('0');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W181: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/188/');
await expect(page.locator('#summary')).toContainText('6 pares documentais');
await expect(page.locator('#sharedAliases')).toContainText('A1, A2');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/970/');
await expect(page.locator('h1')).toContainText('Conciliação de lotes documentais');
await expect(page.locator('#lotRows')).toContainText('Declarado 5 · subtotal 4 · soma completa 4 · diferença -1');
await expect(page.locator('#lotRows')).toContainText('subtotal 3 · soma completa Desconhecido');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1402/');
await expect(page.locator('h1')).toContainText('Produção declarada fictícia');
await expect(page.locator('#knownQuantity')).toContainText('11');
await expect(page.locator('#totalQuantity')).toContainText('Indeterminado');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W182: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/189/');
await expect(page.locator('#summary')).toContainText('3 códigos · 3 lançamentos aceitos');
await expect(page.locator('#totals')).toContainText('Diferença absoluta');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/971/');
await expect(page.locator('h1')).toContainText('Comparar revisões de lotes documentais');
await page.getByRole('button',{name:'Dados',exact:true}).click(); await page.locator('#capture').click(); await page.locator('#comparePackage').click();
await expect(page.locator('#packageMessage')).toContainText('0 eventos em conflito · 7 eventos comuns');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1401/');
await expect(page.locator('h1')).toContainText('Registro de itens e lotes fictícios');
await expect(page.locator('#items')).toContainText('3');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W183: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/190/');
await expect(page.locator('#summary')).toContainText('8 eventos aceitos');
await expect(page.locator('#resourceSummary')).toContainText('2 rótulos declarados · 2 lacunas');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/972/');
await expect(page.locator('h1')).toContainText('Trilhas aceitas entre pacotes documentais');
await page.getByRole('button',{name:'Dados',exact:true}).click(); await page.locator('#capturePackage').click(); await page.locator('#comparePackage').click();
await expect(page.locator('#packageCompareRows')).toContainText('10 iguais · 0 extensões atuais');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1400/');
await expect(page.locator('h1')).toContainText('Especificação e modelo declarados');
await expect(page.locator('#missing')).toContainText('4');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W184: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/191/');
await expect(page.locator('#summary')).toContainText('6 pares · 2 declarados · 2 parciais');
await expect(page.locator('#totals')).toContainText('Ocorrências: conhecida 3');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/973/');
await expect(page.locator('h1')).toContainText('Registro de pendências documentais');
await expect(page.locator('#pendingSummary')).toContainText('4/4 cartões com pendência documental');
await expect(page.locator('#pendingRows')).toContainText('Última tentativa rejeitada');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1399/');
await expect(page.locator('h1')).toContainText('Séries de rótulos documentais');
await expect(page.locator('#pairs')).toContainText('iguais 1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W185: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/192/');
await expect(page.locator('#queueSummary')).toContainText('1 pendentes · 2 ativos · 1 cancelados');
await expect(page.locator('#occupancy')).toContainText('S1 · 2 cartões ativos · 3 índices simbólicos');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/974/');
await expect(page.locator('h1')).toContainText('Registro de mudanças toy');
await expect(page.locator('#summary')).toContainText('7 aceitos toy · 1 rejeitados toy');
await expect(page.locator('#proposals')).toContainText('D-1/v2');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1398/');
await expect(page.locator('h1')).toContainText('Divergências textuais A/B');
await expect(page.locator('#comparison')).toContainText('diferentes 1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W186: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/193/');
await expect(page.locator('#summary')).toContainText('3 projetos fictícios · 2 com totais declarados');
await expect(page.locator('#rows')).toContainText('diferença 7');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/975/');
await expect(page.locator('h1')).toContainText('Inventário digital de objetos fictícios');
await expect(page.locator('#summary')).toContainText('3 aceitos · 2 rejeitados');
await expect(page.locator('#addressRows')).toContainText('I-1, I-2');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1397/');
await expect(page.locator('h1')).toContainText('Mudanças documentais A/B');
await expect(page.locator('#changes')).toContainText('Comparação textual mudou 1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W187: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/194/');
await expect(page.locator('#summary')).toContainText('5 IDs · 1 zonas coincidentes · 1 divergentes');
await expect(page.locator('#rows')).toContainText('I2 · Zona textual diverge');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/976/');
await expect(page.locator('h1')).toContainText('Mural de cartões fictícios');
await expect(page.locator('#summary')).toContainText('3/3 cartões');
await expect(page.locator('#cards')).toContainText('TAG-A, TAG-B');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1396/');
await expect(page.locator('h1')).toContainText('Comparador de capturas documentais');
await expect(page.locator('#versions')).toContainText('0');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W188: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/195/');
await expect(page.locator('#summary')).toContainText('8 eventos aceitos');
await expect(page.locator('#queueSummary')).toContainText('2 ativos na fila · 1 sem abertura');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/977/');
await expect(page.locator('h1')).toContainText('Comparação de tentativas documentais');
await page.getByRole('button',{name:'Dados',exact:true}).click(); await page.locator('#capturePackage').click(); await page.locator('#comparePackage').click();
await expect(page.locator('#packageCompareRows')).toContainText('10 motivos iguais · 0 motivos distintos');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1395/');
await expect(page.locator('h1')).toContainText('Intervalos de estados simbólicos');
await expect(page.locator('#rawTotal')).toContainText('9');
await expect(page.locator('#union')).toContainText('7');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W189: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/196/');
await expect(page.locator('#summary')).toContainText('2 manifestos · 2 símbolos ausentes');
await expect(page.locator('#quantitySummary')).toContainText('absoluta conhecida 2');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/978/');
await expect(page.locator('h1')).toContainText('Comparar roteiros de módulos fictícios');
await expect(page.locator('#comparisonSummary')).toContainText('Comuns 3/5 · só A 1 · só B 1');
await expect(page.locator('#comparisonRows')).toContainText('A referência | B selecionado');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1394/');
await expect(page.locator('h1')).toContainText('Matriz de revisões textuais A/B');
await expect(page.locator('#shown')).toContainText('4');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W190: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/197/');
await expect(page.locator('#summary')).toContainText('2 ativos · 1 arquivados · 5 revisões');
await expect(page.locator('#history')).toContainText('D1 · v1 · Alfa');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/979/');
await expect(page.locator('h1')).toContainText('Prévia de revisão documental');
await page.getByRole('button',{name:'Registrar',exact:true}).click();
await expect(page.locator('#previewResult')).toContainText('Nenhuma prévia calculada');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1393/');
await expect(page.locator('h1')).toContainText('Motivos na matriz A/B');
await expect(page.locator('#reasonTotals')).toContainText('ausência 2');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W191: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/198/');
await expect(page.locator('#summary')).toContainText('3 IDs · 1 trilhas documentais completas · 2 com lacunas');
await expect(page.locator('#summaries')).toContainText('C · 2 IDs distintos');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/980/');
await expect(page.locator('h1')).toContainText('Histórico de lacunas por revisão');
await expect(page.locator('#timelineSummary')).toContainText('6 alterações de sinais');
await expect(page.locator('#timelineRows')).toContainText('total 4→3');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1392/');
await expect(page.locator('h1')).toContainText('Histórico de tags textuais');
await expect(page.locator('#missing')).toContainText('2');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W192: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/199/');
await expect(page.locator('#summary')).toContainText('3 ordenáveis · 3 não ordenáveis · 2 em ciclos');
await expect(page.locator('#sequence')).toContainText('O1 → O2 → O3');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/981/');
await expect(page.locator('h1')).toContainText('Vínculos de remessa documental');
await expect(page.locator('#open')).toHaveText('1');
await expect(page.locator('#pairRows')).toContainText('R3 REF-3 → Sem declaração');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1391/');
await expect(page.locator('h1')).toContainText('Atributos textuais por revisão');
await expect(page.locator('#presenceChanged')).toContainText('1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W193: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/200/');
await expect(page.locator('#summary')).toContainText('2 cartões · 6 pares · 4 lacunas de duração');
await expect(page.locator('#summaries')).toContainText('líquido conhecido 0 / absoluto 2');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/982/');
await expect(page.locator('h1')).toContainText('Catálogo de recursos fictícios');
await expect(page.locator('#topicCoverage')).toContainText('1/2 com código e etiquetas');
await expect(page.locator('#topicCoverage')).toContainText('0/1 com código e etiquetas');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1390/');
await expect(page.locator('h1')).toContainText('Registros versionados A/B');
await expect(page.locator('#comparison')).toContainText('Igual');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W194: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/201/');
await expect(page.locator('#summary')).toContainText('5 IDs · 1 grupos divergentes · 1 atributos divergentes');
await expect(page.locator('#groups')).toContainText('Não agrupados: 1 / 4');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/983/');
await expect(page.locator('h1')).toContainText('Comparar conceitos fictícios');
await expect(page.locator('#conceptSummary')).toContainText('Código Indeterminado');
await expect(page.locator('#conceptRows')).toContainText('TAG-A · Só A');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1389/');
await expect(page.locator('h1')).toContainText('Comparador de códigos fictícios');
await expect(page.locator('#different')).toContainText('1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W195: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/202/');
await expect(page.locator('#summary')).toContainText('6 pares · soma conhecida 10 · 1 lacunas');
await expect(page.locator('#stageSummaries')).toContainText('Etapa 2 · soma conhecida 7');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/984/');
await expect(page.locator('h1')).toContainText('Pacote de conhecimento fictício');
await page.getByRole('button',{name:'Dados',exact:true}).click(); await page.locator('#capture').click();
await expect(page.locator('#packageMessage')).toContainText('Texto do cenário atual preparado');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1388/');
await expect(page.locator('h1')).toContainText('Matriz de revisões A/B');
await expect(page.locator('#matrixSummary')).toContainText('75 comparações');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W196: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/203/');
await expect(page.locator('#summary')).toContainText('1 coincidências · 1 diferenças · 1 lacunas');
await expect(page.locator('#comparison')).toContainText('Rótulo · Beta / Beta · Coincide');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/985/');
await expect(page.locator('h1')).toContainText('Contagens documentais independentes');
await expect(page.locator('#idAudit')).toContainText('códigos REF-2, REF-8');
await expect(page.locator('#coverageAudit')).toContainText('3 correntes conhecidas');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1387/');
await expect(page.locator('h1')).toContainText('Pares de declarações documentais');
await expect(page.locator('#pairSummary')).toContainText('pares indeterminados 2');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W197: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/204/');
await expect(page.locator('#summary')).toContainText('3 IDs · 9 pares · 5 lacunas');
await expect(page.locator('#summaries')).toContainText('L1 / A · soma conhecida 2');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/986/');
await expect(page.locator('h1')).toContainText('Conciliação de contagens A/B');
await expect(page.locator('#stageTotals')).toContainText('Subtotal 3');
await expect(page.locator('#stageTotals')).toContainText('líquida 2 · absoluta 2');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1386/');
await expect(page.locator('h1')).toContainText('Catálogo documental fictício');
await expect(page.locator('#matches')).toContainText('3 resultados');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W198: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/205/');
await expect(page.locator('#summary')).toContainText('3 documentos · 4 revisões · cortes 1/3');
await expect(page.locator('#summaries')).toContainText('Atributo A · 1 coincidências · 1 diferenças · 1 lacunas');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/987/');
await expect(page.locator('h1')).toContainText('Catálogo com marcadores de versão');
await expect(page.locator('#bookmarkRows')).toContainText('M-1 v1 · Histórica');
await expect(page.locator('#bookmarkRows')).toContainText('CODE-1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1385/');
await expect(page.locator('h1')).toContainText('Séries de pontos fictícios');
await expect(page.locator('#endingA')).toContainText('Não declarado');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W199: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/206/');
await expect(page.locator('#summary')).toContainText('3 grupos · 11 extensões conhecidas · 19 desconhecidas');
await expect(page.locator('#history')).toContainText('A · ordinal 2 · X');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/988/');
await expect(page.locator('h1')).toContainText('Observações documentais e estados');
await expect(page.locator('#obsSummary')).toContainText('7 observações únicas');
await expect(page.locator('#obsRows')).toContainText('R3 · D-1 · Rejeitada sem alteração');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1384/');
await expect(page.locator('h1')).toContainText('Mapa de lacunas A/B');
await expect(page.locator('#coverageSummary')).toContainText('Ambas declaradas 1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio W200: três protótipos sintéticos', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/207/');
await expect(page.locator('#summary')).toContainText('4 pares · 1 coincidências · 2 diferenças · 1 lacunas');
await expect(page.locator('#summaries')).toContainText('Delta 1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/989/');
await expect(page.locator('h1')).toContainText('Janela ordinal de registros fictícios');
await expect(page.locator('#conservation')).toContainText('6 únicos = 4 na janela + 1 fora + 1 desconhecidos');
await expect(page.locator('#categoryRows')).toContainText('líquida 0 · absoluta 4');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
await page.goto(origin+'/studio/apps/1383/');
await expect(page.locator('h1')).toContainText('Índice de referências documentais');
await expect(page.locator('#referenceSummary')).toContainText('Compartilhadas 1');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio revisão #13312: incremento documental', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/141/');
await expect(page.locator('#summary')).toContainText('6 pares documentais · 4 pendências');
await expect(page.locator('#lifecycleSummary')).toContainText('6 ativos · 0 removidos');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Studio revisão #12721: incremento documental', async ({page}) => {
 await page.setViewportSize({width:360,height:800});
await page.goto(origin+'/studio/apps/947/');
await expect(page.locator('h1')).toContainText('Sequências de cartões documentais');
await page.getByRole('button',{name:'Dados',exact:true}).click(); await page.locator('#compareDemo').click();
await expect(page.locator('#compareSummary')).toContainText('7 eventos únicos em prefixo comum');
await expect.poll(async()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('Lotes por endereço · ordem, conferência e exportação',async({page})=>{
 await page.setViewportSize({width:320,height:760})
 for(const n of ["067","079","080","081","088","089","093","126","139","145"]){
  await page.goto(origin+'/studio/apps/'+n+'/')
  await page.locator('a[href="/studio/oficina/diario/#fifo"]').click()
  await expect(page.locator('#mode')).toHaveValue('fifo')
 }
 const move=async(action,ref,place,q)=>{
  await page.selectOption('#action',action);await page.fill('#ref',ref);await page.fill('#place',place);await page.fill('#qty',String(q));await page.click('#save')
 }
 await page.fill('#code','M1')
 await move('Receber','L1','A-01-02',5);await move('Receber','L2','B-01-03',7)
 await move('Receber','L1','A-01-02',1);await move('Retirar','L2','B-01-03',1)
 await expect(page.locator('#feedback')).toContainText('primeiro')
 await move('Realocar','L1','C-02-03',3);await move('Retirar','L1','A-01-02',6)
 await move('Receber','L3','inválido',2);await expect(page.locator('#historyList p')).toHaveCount(2)
 await move('Realocar','L1','C-02-03',5);await move('Conferir','L1','C-02-03',4)
 await expect(page.locator('#feedback')).toContainText('Diferença -1')
 await page.reload();await page.fill('#findLot','c-02');await page.locator('#lotList button').click()
 await expect(page.locator('#summary')).toContainText('Saldo 12 un. · próximo lote L1')
 await move('Retirar','L1','C-02-03',5);await expect(page.locator('#summary')).toContainText('próximo lote L2')
 const pending=page.waitForEvent('download');await page.click('#export')
 const data=JSON.parse(readFileSync(await (await pending).path(),'utf8'))
 expect(data.events).toHaveLength(5);expect(data.lots).toHaveLength(1);expect(data.lots[0]).toMatchObject({lot:'L2',qty:7,place:'B-01-03'})
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})

test('Diário · transferências e recontagem por setor',async({page})=>{
 await page.setViewportSize({width:320,height:760})
 for(const n of ["030","085","087","117","120","154"]){
  await page.goto(origin+'/studio/apps/'+n+'/')
  await page.locator('a[href="/studio/oficina/diario/#transfer"]').click()
  await expect(page.locator('#mode')).toHaveValue('transfer')
 }
 const move=async(action,ref,place,q)=>{
  await page.selectOption('#action',action);await page.fill('#ref',ref);await page.fill('#operator','OP1');await page.fill('#place',place);await page.fill('#qty',String(q));await page.click('#save')
 }
 await page.fill('#code','M1')
 await move('Origem','A','Prensa',8);await move('Enviar','B','Prensa',8)
 await move('Enviar','B','Expedição',7);await move('Enviar','B','Expedição',8)
 await move('Conferir','X','Expedição',8);await move('Conferir','B','Expedição',6)
 await move('Enviar','C','Pátio',6)
 await expect(page.locator('#historyList p')).toHaveCount(3)
 await page.reload();await page.fill('#track','expedição');await page.locator('#tracked button').click()
 await expect(page.locator('#summary')).toContainText('diferença -2')
 await move('Conferir','B','Expedição',8);await expect(page.locator('#summary')).toContainText('Disponível')
 const pending=page.waitForEvent('download');await page.click('#export')
 const data=JSON.parse(readFileSync(await (await pending).path(),'utf8'))
 expect(data.events.map(e=>e.status)).toEqual(['Disponível','Em trânsito','Divergência','Disponível'])
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})
