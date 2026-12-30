import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, writeFile, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const root = new URL('../', import.meta.url);
const extra = [
  'assets/vl-tokens.css','assets/fonts.css',
  'assets/fonts/instrument-serif-latin-400-normal.woff2','assets/fonts/space-grotesk-latin-wght-normal.woff2',
  'assets/fonts/ibm-plex-mono-latin-400-normal.woff2','assets/fonts/ibm-plex-mono-latin-500-normal.woff2',
  'assets/fonts/OFL-Instrument-Serif.txt','assets/fonts/OFL-Space-Grotesk.txt','assets/fonts/OFL-IBM-Plex-Mono.txt',
  'assets/revenue-campaign.js','assets/revenue-pilot.js',
  'solucoes/media/raio-x.webp','solucoes/media/mini-utm.webp'
];
test('public artifact contains only commercial storefront, local simulator and unchanged access shortcuts',async(t)=>{
  const tmp=await mkdtemp(join(tmpdir(),'vertice-release-'));t.after(()=>rm(tmp,{recursive:true,force:true}));
  const out=join(tmp,'release');const build=()=>execFileSync(process.execPath,['scripts/build-release.mjs',out],{cwd:root,stdio:'pipe'});build();
  async function inventory(dir){const result=[];for(const e of await readdir(dir,{withFileTypes:true})){if(e.isDirectory()){for(const name of await inventory(join(dir,e.name)))result.push(e.name+'/'+name)}else result.push(e.name)}return result.sort()}
  assert.deepEqual(await inventory(out),['404.html','CNAME','Linux/index.html','index.html','linux/index.html','positivo/index.html','robots.txt','solucoes/index.html','raio-x-vendas/index.html',...extra].sort());
  for(const [route,source] of [['Linux','Linux/index.html'],['linux','Linux/index.html'],['positivo','public/positivo/index.html']]){
    assert.deepEqual(await readFile(join(out,route,'index.html')),await readFile(new URL(source,root)));
  }
  for(const x of extra)assert.deepEqual(await readFile(join(out,x)),await readFile(new URL(x,root)));
  assert.equal((await readFile(join(out,'CNAME'),'utf8')).trim(),'verticelabs.me');
  const robots=await readFile(join(out,'robots.txt'),'utf8');
  assert.match(robots,/Disallow: \/\nAllow: \/\$\nAllow: \/solucoes\/\nAllow: \/raio-x-vendas\//);
  assert.doesNotMatch(robots,/Allow: \/(?:Linux|linux|positivo|pt|en|crm|n1)/i);
  const landing=await readFile(join(out,'index.html'),'utf8');
  assert.equal(landing,await readFile(join(out,'solucoes/index.html'),'utf8'));
  assert.match(landing,/<html lang="pt-BR">/);
  assert.match(landing,/<meta name="viewport"/);
  assert.match(landing,/R\$ 1\.497/);assert.match(landing,/R\$ 197/);
  assert.match(landing,/href="\/raio-x-vendas\/"/);assert.match(landing,/laboratório completo|portfólio completo: temporariamente em manutenção/i);
  const calc=await readFile(join(out,'raio-x-vendas/index.html'),'utf8');
  assert.match(calc,/id="leads"/);assert.match(calc,/id="potential"/);assert.match(calc,/window\.open\('https:\/\/wa\.me\/'\+WA/);
  for (const body of [landing,calc]){
    assert.doesNotMatch(body,/measurement\.js|googletagmanager|data-hud-trigger|href="\/(?:pt|en|crm|n1|klein|Linux|linux|positivo)\//i);
    assert.match(body,/<meta name="referrer" content="no-referrer">/);
  }
  const missing=await readFile(join(out,'404.html'),'utf8');
  assert.match(missing,/<h1 id="status">Página não encontrada<\/h1>/);assert.match(missing,/noindex, nofollow/);assert.doesNotMatch(missing,/<script\b|https?:\/\/|data:|{{\w+}}|\/positivo\/|\/linux\//i);
  assert.ok(Buffer.byteLength(missing)<8192);
  // Never clean or overwrite an existing destination.
  await writeFile(join(out,'sentinel'),'keep');assert.throws(build);assert.equal(await readFile(join(out,'sentinel'),'utf8'),'keep');
});
