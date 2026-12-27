import assert from 'node:assert/strict';
import test from 'node:test';
import { promises as fs } from 'node:fs';
import { join } from 'node:path';
for(const [home,cad] of [['','/tools/cad/'],['pt','/pt/tools/cad/']]){
  test('three workbenches are reachable from '+(home||'EN'),async()=>{
    const html=await fs.readFile(join('dist',home,'index.html'),'utf8');
    const cards=[...html.matchAll(/<article\b[^>]*class="bench"[^>]*>([\s\S]*?)<\/article>/g)].map(m=>m[1]);
    const links=cards.map(block=>block.match(/<a\b[^>]*href="([^"]+)"/)?.[1]);
    assert.deepEqual(links,[cad+'guide/','/n1/','/laboratorio/#bola']);
    for(const link of links)assert.ok((await fs.stat(join('dist',link.split('#')[0],'index.html'))).size>0);
    for(const file of ['laboratorio/js/app.mjs','laboratorio/js/ui/bola.mjs','laboratorio/css/lab.css'])assert.ok((await fs.stat(join('dist',file))).size>0);
    await assert.rejects(fs.stat('dist/laboratorio/tests'),{code:'ENOENT'});await assert.rejects(fs.stat('dist/laboratorio/capturas'),{code:'ENOENT'});
  });
}
