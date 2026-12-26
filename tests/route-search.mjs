// Aqui assert vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import assert from 'node:assert/strict';
import {searchRoutes} from '../assets/route-search.mjs';
const commands=[['Home','/'],['Copy contact',()=>{}]];
const pages=[['Observatório','/observatorio/','pt'],['Mechatronics Bench','/estudos/mecatronica/','en'],['Mecatrônica','/estudos/mecatronica/','pt'],['Linux Security','/en/linux-security/','en']];
assert.deepEqual(searchRoutes(commands,pages,''),commands);
assert.equal(searchRoutes(commands,pages,'observatorio','pt')[0][1],'/observatorio/');
assert.equal(searchRoutes(commands,pages,'observatrio','pt')[0][1],'/observatorio/');
assert.equal(searchRoutes(commands,pages,'linux security')[0][1],'/en/linux-security/');
assert.equal(searchRoutes(commands,pages,'security linux')[0][1],'/en/linux-security/');
assert.equal(searchRoutes(commands,pages,'coppy contact').length,0);
assert.equal(searchRoutes(commands,pages,'zzzz-no-match').length,0);
assert.equal(searchRoutes(commands,pages,'['.repeat(500)).length,0);
console.log('Local fuzzy search: exact, accent, typo, ordering and command safety checks passed');
