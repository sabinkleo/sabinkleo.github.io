import test from 'node:test';
import assert from 'node:assert/strict';
import {checklist,calculate} from '../academy/assets/tools.mjs';
test('six checks distinguish confirmed, failure, untested and not applicable',()=>{
 const x=checklist(['yes','no','unknown','na','yes','na']);
 assert.deepEqual(x,{confirmed:2,applicable:4,failed:[1],unknown:[2]});
 assert.equal(checklist(Array(6).fill('na')).applicable,0);
 assert.throws(()=>checklist(['yes']));
});
test('calculator uses correct ratios and no early rounding',()=>{
 const r=calculate({spend:'300',contacts:'12',qualified:'6',customers:'2',revenue:'900'});
 assert.deepEqual([r.cpl.value,r.cpql.value,r.customerCost.value,r.qualification.value,r.conversion.value,r.roas.value],[25,50,150,.5,1/3,3]);
});
test('zeros and missing data are distinct, division by zero unavailable',()=>{
 const zero=calculate({spend:0,contacts:0,qualified:0,customers:0,revenue:0});
 for(const metric of Object.values(zero))assert.equal(metric.value,null);
 const free=calculate({spend:0,contacts:2,qualified:1,customers:1,revenue:0});assert.equal(free.cpl.value,0);assert.equal(free.roas.value,null);
 assert.equal(calculate({spend:1e-300,revenue:1e308}).roas.value,null);
 const missing=calculate({spend:100,contacts:2,qualified:1,customers:1,revenue:''});assert.equal(missing.roas.reason,'dado não preenchido');
});
test('invalid coorte and amounts rejected',()=>{
 for(const raw of [{spend:-1},{spend:Infinity},{contacts:1.5},{contacts:5,qualified:6},{qualified:1,customers:2},{contacts:2,customers:3},{spend:'1e9'},{spend:' '}])assert.throws(()=>calculate(raw));
});
