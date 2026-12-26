// Aqui readFileSync vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const html=readFileSync('public/lab/usb-gip/index.html','utf8');
const {generate,encode,parse,analyze,telemetry,serialize,compareSnapshot}=vm.runInNewContext(html.split('<script id="codec">')[1].split('</script>')[0]+';({generate,encode,parse,analyze,telemetry,serialize,compareSnapshot})');
for(const dt of [2,4,8]){
 for(const [mode,issues] of Object.entries({ok:0,loss:1,short:2,delay:2,out:2})){
  const rows=generate(mode,dt,80),file=encode(rows),back=parse(file);
  assert.deepEqual(back,rows);
  const decoded=analyze(back,dt);
  assert.equal(decoded.filter(r=>r.issues.length).length,issues);
  assert.equal(decoded[7].seq,255);assert.equal(decoded[8].seq,1);
  if(mode==='short')assert.equal(decoded[12].x,null);
  if(mode==='ok')assert.equal(decoded[12].x,-26214);
  for(const index of [4,8,24,36,52,68,99,file.length-1]){
   const bad=file.slice();bad[index]^=1;assert.throws(()=>parse(bad));
  }
  assert.throws(()=>parse(file.slice(0,-1)));
 }
}
console.log('15 synthetic USBPcap round trips and malformed blocks passed');

const events=telemetry(analyze(generate('loss',4,80),4));
assert.equal(events.length,31);
assert.equal(events[12].event_kind,'warning');
assert.equal(serialize(events,'legacy').split('\n')[13],'gip-offline,1,12,52,warning');
assert.equal(JSON.parse(serialize(events,'jsonl').split('\n')[0]).machine_state,'unknown');
assert.match(compareSnapshot('link'),/ausente/);
assert.match(compareSnapshot('driver'),/DemoHID/);
assert.match(compareSnapshot('gone'),/removido/);
