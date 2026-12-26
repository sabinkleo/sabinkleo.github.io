// Aqui assert vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import assert from 'node:assert/strict';
import cam from '../public/lab/usb-gip/cam.js';
import f from '../public/lab/usb-gip/factory.js';
import {dxf} from '../src/draft/dxf.mjs';
const {bytes}=dxf({layers:[{name:'Peça'}],items:[{kind:'plate',v:[0,0,120,80,8,10,10],style:'solid',layer:0,angle:0}]},true);
const paths=cam.parse(bytes);
assert.deepEqual(paths,[cam.plate(120,80,8)[4],...cam.plate(120,80,8).slice(0,4)]);
assert.throws(()=>cam.parse(bytes.replace('INSUNITS\r\n70\r\n4','INSUNITS\r\n70\r\n1')));
assert.throws(()=>cam.parse(bytes.replace('CIRCLE','ARC')));
assert.throws(()=>cam.parse(bytes.slice(0,-6)));
assert.throws(()=>cam.parse('x'.repeat(262145)));
assert.throws(()=>cam.plate(20,80,4));
for(const feed of [600,1200,2400]){
 const job=cam.plan(paths,feed);
 for(const m of job.moves){
  const p=cam.sample(job,m.end,f);
  assert.deepEqual(p.xy,m.b.map(n=>Math.round(n*100)));
 }
 assert.ok(job.code.includes('G21 G90')&&job.code.endsWith('M30\n'));
}
const neg=cam.plan([[[0,0],[-12.35,8.73]]],600);
assert.deepEqual(cam.sample(neg,neg.time,f).xy,[-1235,873]);
console.log('PASS Draft DXF → XY, three feeds, signed PCNT and invalid imports');
