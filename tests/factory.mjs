// Aqui assert vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const dir='public/lab/usb-gip/';
const html=readFileSync(dir+'index.html','utf8');
const f=vm.runInNewContext(readFileSync(dir+'factory.js','utf8')+'; Factory');
const usb=vm.runInNewContext(html.split('<script id="codec">')[1].split('</script>')[0]+';({generate,analyze})');
assert.equal(f.crc(Buffer.from('123456789')),0x4b37);
for(const dt of [2,4,8]){
 for(const [fault,code] of Object.entries({ok:0,jam:4,can:2,crc:3})){
  const sim=f.run(usb.analyze(usb.generate('ok',dt,80),dt),fault,5);
  assert.ok(sim.slice(0,12).every(r=>!r.code));
  const x=sim[12];
  assert.equal(x.code,code);
  assert.equal(x.tcpResponse.length,6+x.tcpResponse[5]);
  assert.equal(x.tcpResponse[1],13);
  assert.equal(x.rtuRequest.join(','),'1,3,0,0,0,4,68,9');
  assert.equal(x.regs===null,fault==='crc');
  assert.equal(x.measured===null,fault==='can');
  if(x.can)assert.equal(x.can.bytes.length,8);
  const msg=vm.runInNewContext('(function(msg){'+f.bridge(x)[2].func+'})({})');
  assert.ok(msg.payload.includes('vertice_alarm '+code+'\n'));
  assert.equal(msg.payload.includes('vertice_encoder_mm'),code!==2&&code!==3);
 }
 for(const mode of ['loss','delay','out','short']){
  const sim=f.run(usb.analyze(usb.generate(mode,dt,80),dt),'ok',25);
  assert.equal(sim[12].code,1);
  assert.equal(sim[12].actual,sim[11].actual);
 }
}
assert.equal(f.dashboard().panels.length,3);
assert.match(f.plc(37),/Deviation > 37/);
assert.match(f.plc(37,8),/T#8ms/);
console.log('PASS 24 scenarios, CRC, MBAP, flow and dashboard');
