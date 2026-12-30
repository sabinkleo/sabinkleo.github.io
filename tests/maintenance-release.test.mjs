import { allowedEditorialQuery } from '../scripts/editorial-source-query.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, writeFile, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const root = new URL('../', import.meta.url);
const extra = [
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
  assert.deepEqual(await inventory(out),['404.html','CNAME','Linux/index.html','index.html','linux/index.html','positivo/index.html','robots.txt','solucoes/index.html','raio-x-vendas/index.html',...extra,...editor,...academy].sort());
  for(const [route,source] of [['Linux','Linux/index.html'],['linux','Linux/index.html'],['positivo','public/positivo/index.html']]){
    assert.deepEqual(await readFile(join(out,route,'index.html')),await readFile(new URL(source,root)));
  }
  for(const x of extra)assert.deepEqual(await readFile(join(out,x)),await readFile(new URL(x,root)));
  assert.equal((await readFile(join(out,'CNAME'),'utf8')).trim(),'verticelabs.me');
  const robots=await readFile(join(out,'robots.txt'),'utf8');
  assert.match(robots,/Disallow: \/\nAllow: \/\$\nAllow: \/solucoes\/\nAllow: \/raio-x-vendas\//);
  assert.doesNotMatch(robots,/Allow: \/(?:Linux|linux|positivo|pt|en|crm|n1)/i);
  const home=await readFile(join(out,'index.html'),'utf8');
  assert.equal(home,await readFile(new URL('releases/home/index.html',root),'utf8'));
  const landing=await readFile(join(out,'solucoes/index.html'),'utf8');
  assert.notEqual(landing,home);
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
    assert.deepEqual(await readFile(join(out,path)),await readFile(new URL(path,root)));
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
