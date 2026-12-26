// Aqui assert vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import assert from 'node:assert/strict';
import { reconcileAssets, planMaintenance } from '../src/services/industrial-bench.mjs';
const rows=reconcileAssets();
assert.deepEqual(rows.map(x=>x.state),['read','moved','absent']);
assert.equal(rows[1].actual,'B2');
assert.equal(rows[2].actual,null);
assert.deepEqual([0,7,30].map(n=>planMaintenance(n).length),[1,2,3]);
assert.deepEqual(planMaintenance(30).map(x=>x.days),[-4,5,18]);
assert.throws(()=>planMaintenance(Infinity),RangeError);
const result=planMaintenance(7);result[0].days=19;
assert.equal(planMaintenance(7)[0].days,-4);
console.log('Industrial bench: reconciliation, 3 planning windows and isolation passed.');
