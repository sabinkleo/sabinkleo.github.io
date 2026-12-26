import assert from 'node:assert/strict';
import {gate,gates,truthTable,halfAdder} from '../estudos/mecatronica/circuitos/logic.mjs';
import {solve} from '../estudos/mecatronica/circuitos/resistors.mjs';
const expected={AND:[0,0,0,1],OR:[0,1,1,1],XOR:[0,1,1,0],NAND:[1,1,1,0],NOR:[1,0,0,0],XNOR:[1,0,0,1],NOT:[1,0]};
// O for…of percorre os valores de gates. Em cada volta, name representa um deles.
for(const name of gates)assert.deepEqual(truthTable(name).map(row=>row.y),expected[name]);
assert.deepEqual(halfAdder(1,1),{sum:0,carry:1});
assert.throws(()=>gate('AND',2,1));
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-9,actual+' != '+expected);
const r=[1000,3900,5600],v=10;
for(const t of ['series','parallel','mixed','mixed2']){
  const x=solve(t,v,r);
  near(x.power.reduce((a,b)=>a+b),x.totalPower);
  near(x.total,x.totalPower/v);
  if(t==='series') {near(x.eq,10500);near(x.drops.reduce((a,b)=>a+b),v);}
  if(t==='parallel'){near(x.eq,1/(1/1000+1/3900+1/5600));near(x.currents.reduce((a,b)=>a+b),x.total);x.drops.forEach(d=>near(d,v));}
  if(t==='mixed'){near(x.currents[0],x.currents[1]+x.currents[2]);near(x.drops[0]+x.drops[1],v);near(x.drops[1],x.drops[2]);}
  if(t==='mixed2'){near(x.currents[0]+x.currents[2],x.total);near(x.drops[0]+x.drops[1],v);near(x.drops[2],v);}
}
assert.throws(()=>solve('parallel',10,[0,3900,5600]));
console.log('Seven gates, half adder, four circuit topologies, Kirchhoff laws and power conservation verified');
