import assert from 'node:assert/strict';
import { verifyObservatory } from './pages-observatory.mjs';
import { readFileSync, existsSync } from 'node:fs';
const read = (path) => readFileSync(path, 'utf8');
const en = read('dist/index.html');
const pt = read('dist/pt/index.html');
assert.match(en, /<html lang="en"/);
assert.match(pt, /<html lang="pt-BR"/);
assert.match(en.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)[1].replace(/<[^>]+>/g, ' '), /Draw a part\s+in your browser\./);
assert.match(pt.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)[1].replace(/<[^>]+>/g, ' '), /Desenhe uma peça\s+no navegador\./);
assert.match(en, /href="\/pt\/"[^>]*hreflang="pt-BR"/);
assert.match(pt, /href="\/"[^>]*hreflang="en"/);
for (const [html, observatoryRoute, catalogRoute] of [[en, '/en/observatory/', '/agentic-commerce/'], [pt, '/observatorio/', '/pt/agentic-commerce/']]) {
  assert.ok(html.includes('product-shell'));
  assert.ok(html.includes('id="inspection"'), 'Missing inspection sheet');
  assert.ok(html.includes('data-mode="inventory"'));
  assert.ok(html.includes('data-mode="maintenance"'));
  assert.ok(html.includes('data-mode="catalog"'));
  assert.ok(html.includes('data-menu-sheet'), 'Missing shared modal menu');
  assert.ok(html.includes('data-theme-toggle'), 'Missing theme control');
  assert.ok(html.includes('vl-masthead'), 'Missing shared masthead');
  assert.ok(html.includes('vl-global-footer'), 'Missing shared footer');
  for (const route of [observatoryRoute, '/raio-x-vendas/', '/solucoes/', '/en/', '/estudos/mecatronica/', '/en/lab/', '/games/', '/pt/catalogo/', en === html ? '/tools/cad/' : '/pt/tools/cad/']) assert.ok(html.includes('href="' + route + '"'), route);
  assert.ok(html.includes('href="' + catalogRoute), 'Catalog audit link');
  for (const route of [observatoryRoute, '/raio-x-vendas/', '/solucoes/', '/en/', '/estudos/mecatronica/', '/en/lab/', '/games/', '/crm/', catalogRoute]) assert.ok(existsSync('dist' + route + 'index.html'), 'Missing built route: ' + route);
  assert.equal(html.includes('/assets/measurement.js'), html === en);
  assert.ok(!html.includes('href="/crm/"'));
  assert.ok(html.includes('name="width"') && html.includes('value="120"'));
  assert.ok(html.includes('/assets/fonts.css'));
  assert.ok(!html.includes('fonts.googleapis.com'));
  assert.ok(!html.includes('fonts.gstatic.com'));
}
assert.ok(!read('dist/solucoes/index.html').includes('fonts.googleapis.com'), 'The solutions page must use local fonts');
const astroHtml=read('dist/horoscopo/index.html');
// Leia a transformação de um único item dentro de map. O conjunto dos resultados forma astroUrls.
const astroUrls=[...astroHtml.matchAll(/https?:\/\/[^"'`\s]*astronomy-engine[^"'`\s]*/g)].map(match=>match[0]);
assert.deepEqual(astroUrls,['https://cdn.jsdelivr.net/npm/astronomy-engine@2.1.19/+esm'],'Astronomy Engine must load only from its pinned jsDelivr URL');
for (const name of ['index.html', 'config.json', 'crm.mjs', 'transfer.mjs', 'style.css']) {
  assert.equal(read('dist/crm/' + name), read('crm/' + name), 'CRM changed during build: ' + name);
}
assert.equal(read('dist/CNAME'), read('CNAME'));
console.log('V2 built routes, language switch, tracking and untouched CRM checks passed');

for (const slug of ['', 'ai-ops/', 'linux-security/', 'auto-telemetry/']) {
  const route = '/en/' + slug;
  const page = read('dist' + route + 'index.html');
  const url = 'https://verticelabs.me' + route;
  assert.ok(page.includes('rel="canonical" href="' + url + '"'), route);
  assert.ok(page.includes('property="og:url" content="' + url + '"'), route);
  assert.ok(page.includes('name="twitter:card"'), route);
  const json = page.match(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/);
  assert.equal(JSON.parse(json[1]).url, url);
  if (slug) {
    assert.ok(page.includes('client="visible"'), route);
    assert.equal((page.match(/<select\b/g) ?? []).length, 4);
    assert.ok(page.includes('Continue to WhatsApp'), route);
  }
}
console.log('English hub, three diagnostics, structured data and handoffs verified.');

const manifest=JSON.parse(read('dist/observatorio/edicoes.json'));
for(const slug of Object.keys(manifest)){
  const context=JSON.parse(read('dist/observatorio/'+slug+'/context.json'));
  assert.equal(context.slug,slug);
  assert.ok(context.summary && context.sources.length);
  for(const key of ['review','history','social_package','rubric'])assert.ok(!(key in context));
}
for(const route of ['n1','drops','tuning','raio-x-vendas','estudos/mecatronica','horoscopo','klein']){
  assert.ok(read('dist/'+route+'/index.html').includes('/assets/product-tools.css'),route);
}
assert.ok(!read('dist/crm/index.html').includes('/assets/product-tools.css'));
console.log('Article context and public tool styling checks passed.');

verifyObservatory('dist');
