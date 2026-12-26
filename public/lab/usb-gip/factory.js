'use strict';
// Simulation only. No network, device or actuator access.
const Factory = (() => {
  const word = x => [x >>> 8 & 255, x & 255];
  // One count per edge, 25 cycles/mm. The counter starts at the simulated home.
  const gray=[0,1,3,2];
  // Ao chamar decodeAB, o primeiro argumento chega como states. Siga esse nome até a próxima operação.
  function decodeAB(states) {
    let count=0;
    if (!states.length || !gray.includes(states[0])) return null;
    for(let i=1;i<states.length;i++){
      if(!gray.includes(states[i])) return null;
      const step=(gray.indexOf(states[i])-gray.indexOf(states[i-1])+4)%4;
      if(step===2) return null;
      count+=step===3?-1:step;
    }
    return count;
  }
  function edges(from,to) {
    return Array.from({length:Math.abs(to-from)+1},(_,i)=>gray[(from+i*Math.sign(to-from))&3]);
  }
  // Synthetic manual scale only. Signed 24-bit two's complement, 0.01 mm.
  function manual(bits){
    if(!Array.isArray(bits)||bits.length!==24||bits.some(b=>b!==0&&b!==1))return null;
    const n=bits.reduce((v,b,i)=>v|(b<<i),0);
    return (n<<8)>>8;
  }
  function crc(bytes) {
    let value = 0xffff;
    // O for…of percorre os valores de bytes. Em cada volta, byte representa um deles.
    for (const byte of bytes) {
      value ^= byte;
      for (let i=0;i<8;i++) value = (value >>> 1) ^ ((value & 1) ? 0xa001 : 0);
    }
    return value;
  }
  function rtu(body) {
    return [...body,...word(crc(body)).reverse()];
  }
  function tcp(body,id) {
    return [...word(id),0,0,...word(body.length),...body];
  }
  function registers(bytes) {
    if (bytes.length!==13 || bytes[0]!==1 || bytes[1]!==3 || bytes[2]!==8 ||
        crc(bytes)!==0) return null;
    return [3,5,7,9].map(i=>bytes[i]*256+bytes[i+1]);
  }
  // Independent of measured machine state. All coordinates in hundredths of a mm.
  function run(rows, fault, limit) {
    let actual=5000, reference=5000, previous=0, counter=5000;
    return rows.map((row,i)=>{
      const active=i>=Math.min(12,rows.length-1);
      const valid=Number.isInteger(row.x)&&row.issues.length===0;
      const step=Math.min(12,Math.max(0,row.t-previous));
      previous=row.t;
      const advance=valid?Math.round(row.x*step*12/32768):0;
      const bound=x=>Math.min(10000,Math.max(0,x));
      reference=bound(reference+advance);
      if (!(active&&fault==='jam')) actual=bound(actual+advance);
      const ab=edges(counter,actual);
      const delta=decodeAB(ab);
      counter+=delta;
      const can=active&&fault==='can'?null:
        {id:385,dlc:8,bytes:[...word(counter).reverse(),...word(reference).reverse(),
          i&255,Number(valid),0,0]};
      const measured=can?can.bytes[0]+256*can.bytes[1]:null;
      const values=[reference,measured??65535,Number(valid),Number(!!can)];
      const body=[1,3,8,...values.flatMap(word)];
      const response=rtu(body);
      if(active&&fault==='crc') response[response.length-1]^=1;
      const regs=registers(response);
      const code=!regs?3:!regs[3]?2:!regs[2]?1:Math.abs(regs[0]-regs[1])>limit?4:0;
      return {i,t:row.t,reference,actual,counter,delta,ab,measured,can,regs,code,
        rtuRequest:rtu([1,3,0,0,0,4]),rtuResponse:response,
        tcpRequest:tcp([1,3,0,0,0,4],i+1),tcpResponse:tcp(body,i+1)};
    });
  }
  function plc(limit, period=4) {
    if (![2,4,8].includes(period)) throw new RangeError("Cadência inválida");
    return `PROGRAM FactoryBench
VAR
    Reference AT %IW0 : UINT;
    Encoder AT %IW1 : UINT;
    UsbValid AT %IW2 : UINT;
    CanValid AT %IW3 : UINT;
    RtuValid AT %IW4 : UINT;
    Diagnostic AT %MW0 : UINT;
    Deviation : DINT;
END_VAR
Deviation := ABS(UINT_TO_DINT(Reference) - UINT_TO_DINT(Encoder));
IF RtuValid = 0 THEN Diagnostic := 3;
ELSIF CanValid = 0 THEN Diagnostic := 2;
ELSIF UsbValid = 0 THEN Diagnostic := 1;
ELSIF Deviation > ${limit} THEN Diagnostic := 4;
ELSE Diagnostic := 0;
END_IF;
END_PROGRAM
CONFIGURATION BenchConfig
RESOURCE LocalBench ON PLC
TASK Observe(INTERVAL := T#${period}ms, PRIORITY := 0);
PROGRAM Instance WITH Observe : FactoryBench;
END_RESOURCE
END_CONFIGURATION
`;
  }
  function bridge(row) {
    const metrics=['# TYPE vertice_alarm gauge','vertice_alarm '+row.code,
      'vertice_reference_mm '+row.reference/100,
      ...(row.regs&&row.measured!==null?['vertice_encoder_mm '+row.measured/100]:[])].join('\n')+'\n';
    return [
      {id:'ab3100',type:'tab',label:'Vértice · fotografia simulada'},
      {id:'ab3101',type:'http in',z:'ab3100',name:'Métricas de simulação',url:'/vertice-sim/metrics',
       method:'get',upload:false,swaggerDoc:'',x:140,y:100,wires:[['ab3102']]},
      {id:'ab3102',type:'function',z:'ab3100',name:'Amostra estática',
       func:'msg.headers={"Content-Type":"text/plain; version=0.0.4; charset=utf-8"}; msg.payload='+JSON.stringify(metrics)+'; return msg;',
       outputs:1,x:380,y:100,wires:[['ab3103']]},
      {id:'ab3103',type:'http response',z:'ab3100',name:'',statusCode:'200',headers:{},x:600,y:100,wires:[]}
    ];
  }
  function dashboard() {
    return {title:'Vértice · Eixo simulado',schemaVersion:39,version:1,
      __inputs:[{name:'DS_PROMETHEUS',label:'Prometheus',type:'datasource',pluginId:'prometheus',pluginName:'Prometheus'}],
      panels:['Referência (mm)','Encoder (mm)','Código de diagnóstico'].map((title,i)=>({
        id:i+1,title,type:'stat',gridPos:{x:i*8,y:0,w:8,h:6},
        datasource:{type:'prometheus',uid:'${DS_PROMETHEUS}'},
        targets:[{refId:'A',expr:['vertice_reference_mm','vertice_encoder_mm','vertice_alarm'][i],instant:true}]
      }))};
  }
  return {edges,decodeAB,manual,run,crc,registers,plc,bridge,dashboard};
})();
if(typeof module!=='undefined') module.exports=Factory;
