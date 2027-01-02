import './spotify.test.mjs';
import { describe, enrich, discovery, origin } from '../scripts/public-discovery.mjs';
import { runInNewContext } from 'node:vm';
import { allowedEditorialQuery } from '../scripts/editorial-source-query.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, writeFile, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const root = new URL('../', import.meta.url);
const extra = [
  'assets/vitrine.css','assets/retornos.js',
  'assets/vl-tokens.css','assets/fonts.css','assets/site-shell.css',
  'assets/fonts/instrument-serif-latin-400-normal.woff2','assets/fonts/space-grotesk-latin-wght-normal.woff2',
  'assets/fonts/ibm-plex-mono-latin-400-normal.woff2','assets/fonts/ibm-plex-mono-latin-500-normal.woff2',
  'assets/fonts/OFL-Instrument-Serif.txt','assets/fonts/OFL-Space-Grotesk.txt','assets/fonts/OFL-IBM-Plex-Mono.txt',
  'assets/revenue-campaign.js','assets/revenue-pilot.js',
  'solucoes/media/raio-x.webp','solucoes/media/mini-utm.webp',
  'solucoes/media/sites-illustration.webp','solucoes/media/marketing-illustration.webp','solucoes/media/automation-illustration.webp'
];
const editor=['observatorio/index.html','observatorio/feed.xml','observatorio/sitemap.xml','observatorio/assets/site.css','observatorio/assets/site.js','observatorio/assets/compartilhar.png',...['agentic-commerce-walmart-meta','frete-search-console','github-cli-eventos-pr','google-workspace-mcp-cli','shirudo-protecao-linux','observatorio-dezembro-2026','calendario-marketing-2027-q1'].map(s=>'observatorio/'+s+'/index.html')];
const academy=['academy/index.html','academy/ferramentas/index.html','academy/assets/public.css','academy/assets/tools.mjs','academy/assets/learning-illustration.webp',...['anuncio-e-pagina','caminhos-de-contato','contatos-e-vendas','descoberta-local-e-ia','escolher-o-canal','teste-de-criativos'].map(s=>'academy/guia/'+s+'/index.html')];
test('public artifact contains only storefront, services, Academy, simulator, editorial archive and unchanged access shortcuts',async(t)=>{
  const tmp=await mkdtemp(join(tmpdir(),'vertice-release-'));t.after(()=>rm(tmp,{recursive:true,force:true}));
  const out=join(tmp,'release');const build=()=>execFileSync(process.execPath,['scripts/build-release.mjs',out],{cwd:root,stdio:'pipe'});build();
  async function inventory(dir){const result=[];for(const e of await readdir(dir,{withFileTypes:true})){if(e.isDirectory()){for(const name of await inventory(join(dir,e.name)))result.push(e.name+'/'+name)}else result.push(e.name)}return result.sort()}
  assert.deepEqual(await inventory(out),['404.html','CNAME','sitemap.xml','llms.txt','dados-publicos.json','Linux/index.html','index.html','linux/index.html','positivo/index.html','robots.txt','solucoes/index.html','raio-x-vendas/index.html',...extra,...editor,...academy,'spotify/index.html','spotify/core.mjs','spotify/app.mjs'].sort());
  for(const [route,source] of [['Linux','Linux/index.html'],['linux','Linux/index.html'],['positivo','public/positivo/index.html']]){
    assert.deepEqual(await readFile(join(out,route,'index.html')),await readFile(new URL(source,root)));
  }
  for(const x of extra)assert.deepEqual(await readFile(join(out,x)),await readFile(new URL(x,root)));
  assert.equal((await readFile(join(out,'CNAME'),'utf8')).trim(),'verticelabs.me');
  const robots=await readFile(join(out,'robots.txt'),'utf8');
  assert.match(robots,/Disallow: \/\nAllow: \/\$\nAllow: \/solucoes\/\nAllow: \/raio-x-vendas\//);
  assert.doesNotMatch(robots,/Allow: \/(?:Linux|linux|positivo|pt|en|crm|n1)/i);
  for(const file of ['spotify/index.html','spotify/core.mjs','spotify/app.mjs'])assert.deepEqual(await readFile(join(out,file)),await readFile(new URL(file,root)));
  assert.match(await readFile(join(out,'spotify/index.html'),'utf8'),/<meta name="robots" content="noindex,nofollow">/);
  for(const file of ['sitemap.xml','dados-publicos.json','llms.txt'])assert.doesNotMatch(await readFile(join(out,file),'utf8'),/\/spotify\//);
  const home=await readFile(join(out,'index.html'),'utf8');
  assert.equal(home,enrich('/',await readFile(new URL('releases/home/index.html',root),'utf8')));
  const landing=await readFile(join(out,'solucoes/index.html'),'utf8');
  assert.notEqual(landing,home);
  assert.match(home,/<a href="\/dados-publicos\.json">Dados públicos<\/a>/);
  assert.equal((landing.match(/class="service-visual"/g)||[]).length,3);
  assert.equal((landing.match(/<figcaption>Ilustração gerada por IA<\/figcaption>/g)||[]).length,3);
  assert.doesNotMatch(home,/illustration\.webp/);
  assert.match(home,/Conversar grátis pelo WhatsApp/);assert.match(home,/15–30 min/);assert.match(home,/href="\/academy\/"/);
  assert.equal((home.match(/<article class="card">/g)||[]).length,3);
  assert.match(landing,/<html lang="pt-BR">/);
  assert.match(landing,/<meta name="viewport"/);
  assert.match(landing,/R\$ 1\.497/);assert.match(landing,/R\$ 197/);
  assert.match(landing,/href="\/raio-x-vendas\/"/);assert.match(landing,/href="\/observatorio\/"/);assert.match(landing,/laboratório completo|portfólio completo: temporariamente em manutenção/i);
  const calc=await readFile(join(out,'raio-x-vendas/index.html'),'utf8');
  assert.match(calc,/id="leads"/);assert.match(calc,/id="potential"/);assert.match(calc,/window\.open\('https:\/\/wa\.me\/'\+WA/);
  for (const body of [home,landing,calc]){
    assert.doesNotMatch(body,/measurement\.js|googletagmanager|data-hud-trigger|href="\/(?:pt|en|crm|n1|klein|Linux|linux|positivo)\//i);
    assert.match(body,/<meta name="referrer" content="no-referrer">/);
  }
  for (const path of editor) {
    const buf = await readFile(join(out,path));
    const source = await readFile(new URL(path,root));
    if (path.endsWith('.html')) {
      assert.equal(buf.toString(),source.toString().replace('<meta charset="utf-8">','<meta charset="utf-8">\n<meta name="referrer" content="no-referrer">'));
      assert.doesNotMatch(buf.toString(),/measurement\.js|googletagmanager|href="\/(?:crm|n1|linux|positivo|pt|en)\//i);
    } else assert.deepEqual(buf,source);
  }
  assert.match(robots,/Allow: \/academy\//);
  for(const path of academy) {
    const original=await readFile(new URL(path,root));
    if (path.endsWith('.html')) assert.equal(await readFile(join(out,path),'utf8'),enrich('/'+path.replace(/index\.html$/,''),original.toString()));
    else assert.deepEqual(await readFile(join(out,path)),original);
  }
  const academyHome=await readFile(join(out,'academy/index.html'),'utf8');
  assert.match(academyHome,/<img src="\/academy\/assets\/learning-illustration.webp" width="1152" height="864" loading="lazy" decoding="async" alt="[^"]+">/);
  assert.match(academyHome,/<figcaption>Ilustração gerada por IA<\/figcaption>/);
  const tools=await readFile(join(out,'academy/ferramentas/index.html'),'utf8');
  assert.match(tools,/id="check-form"/);assert.match(tools,/id="cost-form"/);
  const archive = await readFile(join(out,'observatorio/index.html'),'utf8');
  const article=await readFile(join(out,'observatorio/observatorio-dezembro-2026/index.html'),'utf8');
  assert.match(archive,/7 matérias/);
  assert.match(archive,/calendario-marketing-2027-q1/);
  const calendar=await readFile(join(out,'observatorio/calendario-marketing-2027-q1/index.html'),'utf8');
  assert.match(calendar,/01\/01\/2027/);assert.match(calendar,/21\/01\/2027/);assert.match(calendar,/Fevereiro\/2027/);
  assert.match(calendar,/31\/12\/2026/);assert.match(calendar,/não indica aumento geral para brasileiros/);
  assert.match(calendar,/v21.0 já expirou em 2025/);
  assert.match(calendar,/datas junto às fontes são datas documentadas/);
  assert.match(archive,/observatorio-dezembro-2026/);
  assert.match(article,/Seis mudanças de dezembro/);
  assert.match(article,/EUA/);assert.match(article,/Austrália/);assert.match(article,/beta público/);
  assert.match(article,/Disponibilidade no Brasil a confirmar/);
  assert.match(robots,/Allow: \/observatorio\//);
  const missing=await readFile(join(out,'404.html'),'utf8');
  assert.match(missing,/<h1 id="status">Página não encontrada<\/h1>/);assert.match(missing,/noindex, nofollow/);assert.doesNotMatch(missing,/<script\b|https?:\/\/|data:|{{\w+}}|\/positivo\/|\/linux\//i);
  assert.ok(Buffer.byteLength(missing)<8192);
  // Never clean or overwrite an existing destination.
  await writeFile(join(out,'sentinel'),'keep');assert.throws(build);assert.equal(await readFile(join(out,'sentinel'),'utf8'),'keep');
});

test('editorial source locale exceptions are exact and do not admit credentials',()=>{
  for(const url of [
    'https://developers.facebook.com/docs/graph-api/changelog/versions?locale=en_US',
    'https://business.facebook.com/business/agencies/agency-program-evolution/?locale=en_GB',
    'https://support.google.com/google-ads/answer/16598240'
  ]) assert.equal(allowedEditorialQuery(new URL(url)),true);
  for(const url of [
    'https://developers.facebook.com/docs/graph-api/changelog/versions?locale=en_US&token=secret',
    'https://developers.facebook.com/docs/graph-api/changelog/versions?locale=fr_FR',
    'https://business.facebook.com/business/agencies/agency-program-evolution/?locale=en_GB&next=bad',
    'https://business.facebook.com/other/?locale=en_GB',
    'https://example.org/?locale=en_US'
  ]) assert.equal(allowedEditorialQuery(new URL(url)),false);
});

test('every listed URL is public, indexable and consistent across the generated files', async t => {
  const folder = await mkdtemp(join(tmpdir(), 'vertice-discovery-'));
  t.after(() => rm(folder, { recursive: true, force: true }));
  const out = join(folder, 'release');
  execFileSync(process.execPath, ['scripts/build-release.mjs', out], { cwd: root });
  const read = path => readFile(join(out, path), 'utf8');
  const expected = ['index.html','solucoes/index.html','raio-x-vendas/index.html',
    ...academy.filter(x => x.endsWith('.html')), ...editor.filter(x => x.endsWith('.html'))]
    .map(path => origin + '/' + path.replace(/index\.html$/, '')).sort();
  const sitemap = await read('sitemap.xml');
  const catalog = JSON.parse(await read('dados-publicos.json'));
  const links = await read('llms.txt');
  const robots = await read('robots.txt');
  assert.deepEqual(robots, await readFile(new URL('releases/home/robots.txt',root), 'utf8'));
  assert.match(robots, /^Sitemap: https:\/\/verticelabs\.me\/sitemap\.xml$/m);
  assert.deepEqual([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]).sort(), expected);
  assert.deepEqual(catalog.pages.map(page => page.url).sort(), expected);
  assert.doesNotMatch(links, /\/(?:crm|n1|positivo|linux|klein|studio|pt|en|404\.html)\//i);
  const allows = robots.split('\n').filter(line => line.startsWith('Allow: ')).map(line => line.slice(7));
  const allowed = path => allows.some(rule => rule.endsWith('$') ? rule.slice(0,-1) === path : path.startsWith(rule));
  for (const path of ['/llms.txt','/dados-publicos.json','/sitemap.xml','/assets/retornos.js','/assets/vitrine.css']) assert.ok(allowed(path),path);
  for (const path of ['/crm/','/Linux/','/linux/','/positivo/','/n1/','/404.html']) assert.ok(!allowed(path),path);
  for (const page of catalog.pages) {
    const { pathname } = new URL(page.url);
    assert.ok(allowed(pathname), pathname);
    assert.ok(links.includes('(' + page.url + ')'));
    const html = await read(pathname.slice(1) + 'index.html');
    assert.deepEqual(describe(pathname,html),page);
    assert.equal((html.match(/<h1[ >]/g)||[]).length,1,pathname);
    const data = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/g)];
    assert.equal(data.length,1,pathname);
    const schema=JSON.parse(data[0][1]);
    assert.equal(schema['@context'],'https://schema.org');
    if (schema['@graph']) {
      const [entity]=schema['@graph'];
      assert.equal(entity.url,page.url);
      assert.equal(entity.description,page.description);
      if (pathname==='/') assert.deepEqual(schema['@graph'].map(n=>n['@type']),['WebPage','Organization','WebSite']);
      if (pathname==='/solucoes/') for (const {item} of entity.mainEntity.itemListElement) {
        assert.ok(html.includes('id="' + new URL(item.url).hash.slice(1) + '"'));
        assert.ok(html.includes(item.name));
      }
    }
    const picture = html.match(/property="og:image" content="([^"]+)"/)?.[1];
    assert.equal(new URL(picture).origin, origin);
    assert.ok((await readFile(join(out, new URL(picture).pathname))).length > 100);
  }
});

test('reject duplicate URLs, noindex and conflicting canonical URLs', () => {
  const html='<head><title>Loja</title><meta name="description" content="Teste"><link rel="canonical" href="https://verticelabs.me/"></head>';
  const page=describe('/',html);
  assert.throws(()=>discovery([page,page]));
  assert.throws(()=>describe('/solucoes/',html));
  assert.throws(()=>describe('/',html+html));
  assert.throws(()=>describe('/',html+'<meta name="robots" content="noindex">'));
  const escaped=enrich('/',html.replace('Teste','&lt;/script&gt;'));
  assert.equal((escaped.match(/<\/script>/g)||[]).length,1);
});

test('home calculator handles invalid data, extremes, percentages, and example reset offline',async () => {
  const nodes = new Map();
  for (const id of ['recebidos','respondidos','exemplo','resultado','pendentes','arco','periodo']) {
    const value = id === 'recebidos' ? '24' : '17';
    nodes.set(id, { value, defaultValue:value, readOnly:true, hidden:true, classList:{toggle(){}},
      style:{setProperty(){}}, setAttribute(k,v){this[k]=v;}, addEventListener(k,fn){this[k]=fn;}, focus(){} });
  }
  const get = id=>nodes.get(id);
  const script = await readFile(new URL('assets/retornos.js', root),'utf8');
  runInNewContext(script, {document:{getElementById:get}});
  let tool;
  const modelContext={registerTool(t){tool=t;}};
  runInNewContext(script, {document:{getElementById:get,modelContext}});
  assert.equal(tool.name,'calcular_pedidos_sem_resposta');
  assert.equal(tool.annotations.readOnlyHint,true);
  assert.equal((await tool.execute({recebidos:12,respondidos:9})).fracaoPendente,.25);
  assert.equal((await tool.execute({recebidos:0,respondidos:0})).fracaoPendente,null);
  assert.equal((await tool.execute({recebidos:10,respondidos:2})).pendentes,8);
  for(const bad of [null,{}, {recebidos:2,respondidos:3}, {recebidos:1.2,respondidos:0},
    {recebidos:1,respondidos:'0'}, {recebidos:50,respondidos:2,extra:'blocked'}]) {
    await assert.rejects(tool.execute(bad),/Verifique os totais/);
  }
  assert.equal(get('pendentes').textContent,'7');
  assert.equal(get('recebidos').value,'24');
  runInNewContext(script, {document:{getElementById:get},navigator:{modelContext:{registerTool(){throw Error('unsupported');}}}});
  assert.equal(get('recebidos').readOnly,false);
  const check=(a,b,pattern,count)=>{
    get('recebidos').value=a;get('respondidos').value=b;get('respondidos').input();
    assert.match(get('resultado').textContent,pattern);
    assert.equal(get('pendentes').textContent,count);
  };
  check('24','17',/29,2%/,'7');
  check('0','0',/Nenhum pedido/,'0');
  check('0','1',/superar/,'—');
  check('10','10',/Todos os pedidos/,'0');
  check('12','11',/1 pedido aguarda/,'1');
  check('999999','0',/100%/,'999999');
  check('999999','1',/mais de 99,9%/,'999998');
  check('999999','999998',/menos de 0,1%/,'1');
  for(const bad of ['','-1','1.2','1e3','1,5','ten','1000000','NaN']) check(bad,'0',/inteiros/,'—');
  get('exemplo').click();
  assert.equal(get('pendentes').textContent,'7');
  assert.equal(get('respondidos')['aria-invalid'],'false');
});
