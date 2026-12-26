// Aqui assert vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import assert from 'node:assert/strict';
import {decode,encodeCsv,rowId} from '../crm/transfer.mjs';
const records=[{lead:{id:'demo-1',name:'Clínica "Teste", Ltda.',city:'São Paulo',evidence:[{text:'Linha 1\nLinha 2; com vírgula, e aspas ".'}]},state:{received:97,history:[{at:'2026-12-04',text:'Retorno\nconfirmado'}]}},{lead:{id:'demo-2',name:'=HYPERLINK("example")'},state:{}}];
const csv=encodeCsv(records);
assert.ok(csv.startsWith('lead,state\r\n'));
assert.deepEqual(decode(csv,'fixture.csv'),records);
assert.deepEqual(decode('\uFEFF'+csv,'fixture.CSV'),records);
assert.deepEqual(decode(encodeCsv([]),'fixture.csv'),[]);
assert.deepEqual(decode(JSON.stringify(records),'fixture.json'),records);
assert.throws(()=>decode('lead,state\r\n"{}","{}","extra"','bad.csv'));
assert.throws(()=>decode('state,lead\r\n"{}","{}"','bad.csv'));
assert.throws(()=>decode('lead,state\r\n"unclosed','bad.csv'));
assert.throws(()=>decode(encodeCsv([records[0],records[0]]),'bad.csv'),/ID repetido/);
assert.equal(await rowId('demo-1'),await rowId('demo-1'));
assert.notEqual(await rowId('demo-1'),await rowId('demo-2'));
console.log('CRM transfer: legacy header, quoting, BOM, nested data, malformed rows and canonical IDs passed');
