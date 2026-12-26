import {UTMModel,GEOMETRY,AREA_MM2,MAX_FORCE_N,MAX_STRESS_MPA,STEPS_PER_MM,FAULT_FORCE_N,fringeRGB,response,intensity} from '../physics/utm.mjs';
import {SimulatorDevice} from '../device/simulator.mjs';
import {exportCSV} from './common.mjs';
const fmt=(v,d=2)=>v===null||!Number.isFinite(v)?'—':v.toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
const $=(r,s)=>r.querySelector(s);
const rgb=a=>`rgb(${a.join(',')})`;
// Ao chamar plot, o primeiro argumento chega como canvas. Siga esse nome até a próxima operação.
function plot(canvas,history,compliance,modulusMPa){
  const width=Math.max(260,canvas.clientWidth||330),height=208,dpr=Math.min(2,devicePixelRatio||1);
  if(canvas.width!==Math.round(width*dpr)||canvas.height!==Math.round(height*dpr)){canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr)}
  const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
  const textColor=getComputedStyle(canvas).color||'#8395aa';
  const l=40,r=width-12,t=14,b=height-32;
  const lim=response(15,compliance,modulusMPa).crossheadMm/GEOMETRY.lengthMm*100;
  const xmax=Math.max(.8,lim*1.12,...history.map(v=>v.crossheadMm/GEOMETRY.lengthMm*100*1.05));
  const X=x=>l+x/xmax*(r-l),Y=y=>b-y/15*(b-t);
  ctx.font='11px system-ui'; ctx.textAlign='right';ctx.fillStyle=textColor;ctx.strokeStyle='rgba(127,138,154,.20)';
  for(let i=0;i<=5;i++){const y=i*3;ctx.beginPath();ctx.moveTo(l,Y(y));ctx.lineTo(r,Y(y));ctx.stroke();ctx.fillText(y.toString(),l-6,Y(y)+4)}
  ctx.textAlign='center';for(let i=0;i<=4;i++){const x=xmax*i/4;ctx.beginPath();ctx.moveTo(X(x),t);ctx.lineTo(X(x),b);ctx.stroke();ctx.fillText(x.toFixed(2),X(x),b+14)}
  ctx.fillText('Deformação (%)',l+(r-l)/2,height-3);ctx.save();ctx.translate(10,t+(b-t)/2);ctx.rotate(-Math.PI/2);ctx.fillText('Tensão (MPa)',0,0);ctx.restore();
  function line(getx,color){ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(X(0),Y(0));for(const v of history)ctx.lineTo(X(getx(v)),Y(v.stressMPa));ctx.stroke()}
  line(v=>v.crossheadMm/GEOMETRY.lengthMm*100,'#fb923c');line(v=>v.strain*100,'#22c55e');
}
export default function mount(root){
  const model=new UTMModel(),device=new SimulatorDevice(model);device.connect();
  root.innerHTML=`
  <div class="bench-header"><div><span class="utm-kicker">BANCADA 01 · SIMULAÇÃO</span><h2>Mini-UTM + Fotoelasticidade</h2><p>Ensaio virtual de tração elástica e polariscopia de policarbonato. Sem controle de atuadores ou aquisição física.</p></div></div>
  <section class="panel" aria-label="Parâmetros do ensaio"><div class="controls utm-controls">
    <label>Tensão desejada (MPa) <output id="utm-target-text">5,00</output><input id="utm-target" type="range" min="0" max="15" step=".01" value="5"></label>
    <label>Compliance (mm/N) <output id="utm-compliance-text">0,0020</output><input id="utm-compliance" type="range" min="0" max=".02" step=".0001" value=".002"></label>
    <label>Ângulo polarizador (°) <output id="utm-angle-text">45</output><input id="utm-angle" type="range" min="0" max="90" step="1" value="45"></label>
    <label>Premissa E (GPa) <output id="utm-modulus-text">2,30</output><input id="utm-modulus" type="range" min="1" max="4" step=".05" value="2.3"></label>
    <label>Premissa |C| (10⁻¹² Pa⁻¹) <output id="utm-coefficient-text">78</output><input id="utm-coefficient" type="range" min="20" max="150" step="1" value="78"></label>
    <label>Velocidade da rampa virtual (MPa/s) <output id="utm-rate-text">3,0</output><input id="utm-rate" type="range" min=".1" max="15" step=".1" value="3"></label>
  </div><div class="actions">
    <button type="button" class="btn" id="utm-start">Iniciar</button><button type="button" class="btn" id="utm-stop">Pausar</button>
    <button type="button" class="btn" id="utm-reset">Reiniciar / limpar falha</button><button type="button" class="btn utm-danger" id="utm-estop">E-STOP</button>
    <button type="button" class="btn" id="utm-fault">Simular falha de célula</button><button type="button" class="btn" id="utm-csv">Exportar CSV</button>
  </div>
  <div class="utm-status" role="status" aria-live="polite"><strong id="utm-status">PRONTO</strong><span id="utm-reason"></span></div>
  </section>
  <div class="metric-grid utm-metrics">
    <div class="metric"><span>Força medida</span><strong id="utm-force">0,00</strong><small>N · cap 152,64 N</small></div>
    <div class="metric"><span>Tensão</span><strong id="utm-stress">0,00</strong><small>MPa · ≤15</small></div>
    <div class="metric"><span>Alongamento espécime</span><strong id="utm-elong">0,000</strong><small>mm</small></div>
    <div class="metric"><span>Deslocamento travessa</span><strong id="utm-crosshead">0,000</strong><small>mm · <span id="utm-steps">0</span> passos virtuais</small></div>
    <div class="metric"><span>Módulo aparente</span><strong id="utm-apparent">—</strong><small>GPa · sem compensação</small></div>
    <div class="metric"><span>Módulo corrigido</span><strong id="utm-corrected">—</strong><small>GPa · referência E configurada</small></div>
  </div>
  <div class="visual-grid">
    <section class="panel"><h3>Curva tensão × deformação</h3><p class="utm-legend"><span class="utm-green">● Corrigida</span> <span class="utm-orange">● Aparente</span></p><canvas class="chart utm-chart" id="utm-curve" role="img" aria-label="Gráfico de tensão versus deformação, aparente e corrigida"></canvas><p><small>Histórico do ensaio. Alterar compliance durante uma rampa muda a relação força/deslocamento; reinicie para uma comparação controlada.</small></p></section>
    <section class="panel"><h3>Polariscópio virtual</h3><svg viewBox="0 0 320 150" class="utm-optic" aria-label="Espécime em polariscópio cruzado: cor aproximada das franjas"><rect x="10" y="10" width="300" height="130" rx="12" fill="#07121b" stroke="#7f92a5"/><g id="utm-polarizer"><line x1="45" y1="26" x2="45" y2="124" stroke="#648eb4" stroke-width="3"/><line x1="28" y1="26" x2="28" y2="124" stroke="#648eb4"/><line x1="62" y1="26" x2="62" y2="124" stroke="#648eb4"/></g><path id="utm-specimen" d="M100 28 H220 V52 L202 62 V88 L220 98 V122 H100 V98 L118 88 V62 L100 52 Z" fill="black" stroke="#fff" stroke-width="1.3"/><line x1="270" y1="30" x2="270" y2="120" stroke="#cbd5e1" stroke-dasharray="5 3"/><text x="16" y="144" font-size="9" fill="#7896ad">POLARIZADOR</text><text x="235" y="144" font-size="9" fill="#7896ad">ANALISADOR</text><text x="160" y="78" fill="white" stroke="black" stroke-width=".3" text-anchor="middle" font-size="9">CARGA UNIAXIAL</text></svg><div id="utm-fringe-strip" class="utm-fringe-strip" aria-label="Faixa de franjas por tensão de zero a quinze MPa"></div><div class="utm-strip-label"><span>0 MPa</span><span>σ por faixa →</span><span>15 MPa</span></div><small>Cor aproximada de oito canais discretos; faixa inferior representa uma variação conceitual de tensão, não mapa espacial de tensões medido.</small></section>
    <section class="panel"><h3>Intensidade espectral relativa</h3><div id="utm-spectrum" class="utm-spectrum"></div><p>555 nm: <strong id="utm-i555">0,000</strong> · Primeira extinção não nula a 45°: <strong id="utm-extinction">2,224</strong> MPa.</p></section>
    <section class="panel equations"><h3>Modelo físico</h3><p>Cupons de policarbonato: 3,18 × 3,20 mm; A = 10,176 mm²; L₀ = 25,4 mm; E nominal = 2.300 MPa (editável). Regime: tração uniaxial elástica até 15 MPa.</p><p><strong>σ = F/A · ε = σ/E · δ = εL₀ + Fc</strong><br>c: compliance da máquina (mm/N). E<sub>aparente</sub> = σ/(δ/L₀); E<sub>corrigido</sub> = σ / [(δ−Fc)/L₀].</p><p><strong>I/I₀ = sen²(2θ) sen²(πC t σ/λ)</strong><br>|C| nominal = 78 × 10⁻¹² Pa⁻¹ (editável); t = 3,2 mm; λ em metros, tensão em Pa. Quando θ = 0°, a intensidade prevista é zero.</p><p><strong>Microposicionamento virtual:</strong> 200 × 16 × (60/20) ÷ 2 = 4.800 passos/mm (Tr8×2). Apenas cálculo: sem sinal para motor.</p><p><strong>FAULT:</strong> |F| ≥ 900 N ou célula inválida. O modelo para no limite elástico de 152,64 N; 900 N não é autorização de carga física. E-STOP trava a simulação até reset.</p><p><small>Modelo idealizado: não representa plasticidade, ruptura, atrito, creep, força calibrada ou mapas de concentração. Não é projeto de máquina ou instrução de ensaio físico.</small></p></section>
    <section class="panel"><h3>O que estou vendo</h3><p>A força virtual alonga o espécime; a travessa parece deslocar mais que o cupom devido à compliance. A curva corrigida retira esse deslocamento adicional. O material sob tensão modifica a fase da luz policromática, e polarizadores cruzados produzem franjas de intensidade dependente de θ, λ e σ. A cor exibida é aproximação didática: não é fotografia nem resultado colorimétrico.</p></section>
    <section class="panel"><h3>O que construir na bancada real</h3><p>Conceitos para planejamento docente: estrutura de ensaio adequada à carga, célula de carga calibrada, medição independente de deslocamento/deformação, fonte óptica, polarizador e analisador, proteção e parada de emergência. A definição das cargas, dimensões e validação da proteção cabe ao responsável técnico/laboratório. Esta página não fornece projeto mecânico, ligação física nem comando do equipamento.</p></section>
  </div>`;
  const q=id=>$(root,'#utm-'+id);
  const canvas=q('curve'),status=q('status'),reason=q('reason'),strip=q('fringe-strip'),spectrumEl=q('spectrum');
  const channels=model.snapshot().spectrum;
  spectrumEl.innerHTML=channels.map(ch=>`<div class="utm-channel" data-nm="${ch.wavelengthNm}"><span>${ch.wavelengthNm} nm</span><div class="utm-bar"><i style="background:${rgb(ch.rgb.map(x=>Math.round(x*255)))}"></i></div><output>0,000</output></div>`).join('');
  strip.innerHTML=Array.from({length:61},()=>'<i></i>').join('');
  let oldAngle=null,oldC=null,oldStatus=null,oldReason=null,last=0,raf=0;
  function config(){
    const values={targetStress:+q('target').value,angle:+q('angle').value,compliance:+q('compliance').value,rate:+q('rate').value,modulusMPa:+q('modulus').value*1000,stressOpticPaInv:+q('coefficient').value*1e-12};
    model.configure(values);
    q('target-text').textContent=fmt(values.targetStress);q('compliance-text').textContent=fmt(values.compliance,4);q('angle-text').textContent=fmt(values.angle,0);q('rate-text').textContent=fmt(values.rate,1);q('modulus-text').textContent=fmt(values.modulusMPa/1000,2);q('coefficient-text').textContent=fmt(values.stressOpticPaInv/1e-12,0);
  }
  for(const id of ['target','angle','compliance','rate','modulus','coefficient'])q(id).addEventListener('input',config);
  function render(){
    const s=device.read();
    q('force').textContent=fmt(s.measuredForceN);q('stress').textContent=fmt(s.stressMPa);q('elong').textContent=fmt(s.sampleMm,3);q('crosshead').textContent=fmt(s.crossheadMm,3);
    q('steps').textContent=fmt(s.steps,0);q('apparent').textContent=fmt(s.apparentMPa===null?null:s.apparentMPa/1000);q('corrected').textContent=fmt(s.correctedMPa===null?null:s.correctedMPa/1000);
    const locked=['FAULT','E-STOP'].includes(s.status);
    const msg=locked?s.status:(device.running===false&&s.status==='ENSAIO'?'PAUSADO':s.status);
    if(msg!==oldStatus){status.textContent=msg;status.dataset.fault=locked?'yes':'no';oldStatus=msg}
    if(s.reason!==oldReason){reason.textContent=s.reason;oldReason=s.reason}
    q('start').disabled=locked;q('target').disabled=locked;q('compliance').disabled=locked;q('modulus').disabled=locked;q('coefficient').disabled=locked;
    q('specimen').setAttribute('fill',rgb(s.fringeRGB));q('polarizer').setAttribute('transform',`rotate(${s.angle-45} 45 75)`);
    for(const [i,ch] of s.spectrum.entries()){const row=spectrumEl.children[i];row.querySelector('i').style.width=`${ch.intensity*100}%`;row.querySelector('output').textContent=fmt(ch.intensity,3)}
    q('i555').textContent=fmt(intensity(s.stressMPa,555,s.angle,s.stressOpticPaInv),3);
    q('extinction').textContent=fmt(555e-9/(s.stressOpticPaInv*GEOMETRY.thicknessMm/1000)/1e6,3);
    if(oldAngle!==s.angle||oldC!==s.stressOpticPaInv){[...strip.children].forEach((el,i)=>el.style.background=rgb(fringeRGB(15*i/60,s.angle,s.stressOpticPaInv)));oldAngle=s.angle;oldC=s.stressOpticPaInv}
    plot(canvas,model.history,s.compliance,s.modulusMPa);
  }
  // Este trecho registra uma função. Ela será chamada quando ocorrer o evento click.
  q('start').addEventListener('click',()=>{config();device.start();render()});
  q('stop').addEventListener('click',()=>{device.stop();render()});
  q('reset').addEventListener('click',()=>{device.stop();device.reset();q('target').value=5;config();render()});
  q('estop').addEventListener('click',()=>{model.estop();device.stop();render()});
  q('fault').addEventListener('click',()=>{model.injectCellFault();device.stop();render()});
  q('csv').addEventListener('click',()=>{const s=device.read(); const src=model.history.length?model.history:[{time:s.time,...s,I555:intensity(s.stressMPa,555,s.angle,s.stressOpticPaInv)}];exportCSV('utm_simulacao.csv',src.map(v=>({time_s:v.time,stress_MPa:v.stressMPa,force_N:v.forceN,strain:v.strain,elongation_mm:v.sampleMm,crosshead_mm:v.crossheadMm,E_apparent_MPa:v.apparentMPa,E_corrected_MPa:v.correctedMPa,steps:v.steps,I555:v.I555,angle_deg:v.angle,compliance_mm_per_N:v.compliance,premise_E_MPa:v.modulusMPa,premise_C_Pa_inv:v.stressOpticPaInv})))});
  function frame(ts){const dt=last?Math.min(.1,(ts-last)/1000):0;last=ts;device.tick(dt);render();raf=requestAnimationFrame(frame)}
  config();render();raf=requestAnimationFrame(frame);
  return ()=>{cancelAnimationFrame(raf);device.stop()};
}
