import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, writeFile, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const root = new URL('../', import.meta.url);
test('maintenance artifact is explicit, isolated, accessible without scripts and never overwrites an existing output', async(t)=>{
  const tmp=await mkdtemp(join(tmpdir(),'vertice-release-'));t.after(()=>rm(tmp,{recursive:true,force:true}));
  const out=join(tmp,'release');const build=()=>execFileSync(process.execPath,['scripts/build-release.mjs',out],{cwd:root,stdio:'pipe'});build();
  async function inventory(dir) {const result=[];for(const e of await readdir(dir,{withFileTypes:true})){if(e.isDirectory()){for(const name of await inventory(join(dir,e.name)))result.push(e.name+'/'+name)}else result.push(e.name)}return result.sort()}
  assert.deepEqual(await inventory(out),['404.html','CNAME','Linux/index.html','index.html','linux/index.html','positivo/index.html','robots.txt'].sort());
  for (const [route,source] of [['Linux','Linux/index.html'],['linux','Linux/index.html'],['positivo','public/positivo/index.html']]){
    assert.deepEqual(await readFile(join(out,route,'index.html')),await readFile(new URL(source,root)));
  }
  assert.equal((await readFile(join(out,'CNAME'),'utf8')).trim(),'verticelabs.me');
  assert.equal(await readFile(join(out,'robots.txt'),'utf8'),'User-agent: *\nDisallow: /\n');
  for(const [route,title] of [['index.html','Site em manutenção'],['404.html','Página não encontrada']]){
    const body=await readFile(join(out,route),'utf8');
    assert.ok(body.includes('<h1 id="status">'+title+'</h1>'));assert.match(body,/<html lang="pt-BR">/);
    assert.match(body,/<meta name="viewport"/);assert.match(body,/noindex, nofollow/);
    assert.doesNotMatch(body,/<script\b|https?:\/\/|data:|{{\w+}}|\/positivo\/|\/linux\//i);
    assert.ok(Buffer.byteLength(body)<8192);
  }
  await writeFile(join(out,'sentinel'),'keep');assert.throws(build);assert.equal(await readFile(join(out,'sentinel'),'utf8'),'keep');
});
