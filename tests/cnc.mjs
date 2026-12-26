import assert from 'node:assert/strict';
import f from '../public/lab/usb-gip/factory.js';
import model from '../public/lab/usb-gip/smart_stop_model.js';
import trial from '../public/lab/usb-gip/cnc.js';
for(const v of [-8388608,-325,0,1250,8388607])
 assert.equal(f.manual(Array.from({length:24},(_,i)=>v>>i&1)),v);
for(const b of [null,[],Array(23).fill(0),Array(24).fill(2)])assert.equal(f.manual(b),null);
assert.equal(f.decodeAB([0,1,3,2,0]),4);
assert.equal(f.decodeAB([0,2,3,1,0]),-4);
assert.equal(f.decodeAB([0,1,3,1,0]),0);
for(const states of [[],[0,3],[1,2],[4]])assert.equal(f.decodeAB(states),null);
for(let n=0;n<=10000;n+=17){
 const dist=Math.min(10000-n,144);
 assert.equal(f.decodeAB(f.edges(n,n+dist)),dist);
 assert.equal(f.decodeAB(f.edges(n+dist,n)),-dist);
}
for(const sign of [-1,1]){
 const sim=f.run(Array.from({length:32},(_,i)=>({t:i*4,x:sign*26000,issues:[]})),'ok',25);
 // O for…of percorre os valores de sim. Em cada volta, r representa um deles.
 for(const r of sim)assert.equal(r.counter,r.regs[1]);
 const stop=(ms,a=800,est=800,nc='ok')=>trial(sim,12,model,ms,a,est,nc);
 const fast=stop(1),slow=stop(45);
 assert.ok(Math.abs(fast.error)<1e-9);
 assert.ok(Math.abs(slow.lead-fast.lead-.044*fast.v)<1e-9);
 const heavy=stop(1,480);
 assert.ok(heavy.error>stop(1,480,heavy.next).error);
 assert.ok(stop(1,800,800,sign>0?'right':'left').reason);
 assert.ok(!stop(1,800,800,sign>0?'left':'right').reason);
 assert.ok(stop(1,800,800,'both').reason);
 assert.ok(trial(sim,0,model,1,800,800,'ok').reason);
 sim[12].code=2;
 assert.ok(stop(1).reason);
}
console.log('PASS quadrature, manual DRO, CAN, travel direction, latency and learning');
