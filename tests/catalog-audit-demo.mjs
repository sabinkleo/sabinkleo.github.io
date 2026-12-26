// Aqui assert vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import assert from 'node:assert/strict';
import { sampleCatalog, repairedCatalog, inspectCatalog } from '../src/services/catalog-audit.mjs';
assert.deepEqual(inspectCatalog(sampleCatalog()), [
 {sku:'2401',issues:['brand','size']},{sku:'8832',issues:['stock']},{sku:'5907',issues:[]}
]);
assert.deepEqual(inspectCatalog(repairedCatalog()).map(x=>x.issues),[[],[],[]]);
assert.deepEqual(inspectCatalog([{sku:'bad',brand:' ',sizes:[null],stock:-1}])[0].issues,['brand','size','stock']);
assert.deepEqual(inspectCatalog(sampleCatalog()).filter(x=>x.issues.length).length,2);
