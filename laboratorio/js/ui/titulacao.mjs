import { TitrationModel, MICROLITERS_PER_MICROSTEP, concentrationFromEquivalence } from '../physics/titulacao.mjs';
import { SimulatorDevice } from '../device/simulator.mjs';
import { exportCSV } from './common.mjs';

const fmt=(n, digits=2)=> n===null || n===undefined ? '—' : n.toLocaleString('pt-BR',{minimumFractionDigits:digits,maximumFractionDigits:digits});

function chart(canvas, points, key, options={}) {
  const rect=canvas.getBoundingClientRect();
  const w=Math.max(250,rect.width||500),h=Math.max(180,rect.height||230),dpr=Math.min(2,window.devicePixelRatio||1);
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)) {
    canvas.width=Math.round(w*dpr); canvas.height=Math.round(h*dpr);
  }
  const ctx=canvas.getContext('2d');
  // O ! inverte o teste de ctx. Se o valor for falso, vazio ou ausente, o return encerra a função.
  if (!ctx) return;
  ctx.setTransform(dpr,0,0,dpr,0,0); ctx.clearRect(0,0,w,h);
  const l=48,r=w-13,t=12,b=h-36, yMin=options.yMin??0,yMax=options.yMax??14;
  const X=x=>l+(r-l)*x/20;
  const Y=y=>b-((y-yMin)/(yMax-yMin))*(b-t);
  const styles=getComputedStyle(canvas);
  ctx.strokeStyle='rgba(119,143,164,.3)';ctx.fillStyle=styles.color||'#64748b';ctx.font='11px system-ui';
  ctx.lineWidth=1;ctx.textAlign='right';ctx.textBaseline='middle';
  for(let i=0;i<=4;i++){
    const y=yMin+(yMax-yMin)*i/4, py=Y(y);
    ctx.beginPath();ctx.moveTo(l,py);ctx.lineTo(r,py);ctx.stroke();
    ctx.fillText(String(Math.round(y*10)/10),l-6,py);
  }
  ctx.textAlign='center';ctx.textBaseline='top';
  for(let i=0;i<=4;i++){
    const x=5*i,px=X(x);
    ctx.beginPath();ctx.moveTo(px,t);ctx.lineTo(px,b);ctx.stroke();
    ctx.fillText(String(x),px,b+5);
  }
  ctx.fillText('V NaOH (mL)',(l+r)/2,b+20);
  ctx.save();ctx.beginPath();ctx.rect(l,t,r-l,b-t);ctx.clip();
  if(options.eq!==null && options.eq!==undefined){
    const x=X(options.eq);
    ctx.strokeStyle='#eab308';ctx.lineWidth=2;ctx.setLineDash([5,4]);
    ctx.beginPath();ctx.moveTo(x,t);ctx.lineTo(x,b);ctx.stroke();ctx.setLineDash([]);
  }
  ctx.strokeStyle=options.color||'#0ba7aa';ctx.lineWidth=2.2;ctx.beginPath();
  let begun=false;
  for(const point of points){
    const val=point[key];
    if(!Number.isFinite(val))continue;
    const x=X(point.volumeMl),y=Y(val);if(!begun){ctx.moveTo(x,y);begun=true;}else ctx.lineTo(x,y);
  }
  ctx.stroke();ctx.restore();
}

export default function mount(root) {
  root.innerHTML=`
  <style>
    .tit-lab .panel.controls{display:block}
    .tit-lab .controls label{display:grid;gap:5px}
    .tit-lab .controls input[type="range"]{width:100%;accent-color:#0ba7aa}
    .tit-lab .tit-settings{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:12px}
    .tit-lab .tit-mode{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:10px 0}
    .tit-lab .tit-mode input{accent-color:#0ba7aa}
    .tit-lab .tit-apparatus{width:100%;max-width:460px;display:block;margin:auto}
    .tit-lab canvas{width:100%;height:230px;display:block}
    .tit-lab .tit-chart{min-width:0;overflow:hidden}
    .tit-lab .tit-unknown label{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
    .tit-lab .tit-unknown input[type="number"]{width:100px}
    .tit-lab .tit-status{min-height:1.35em}
    .tit-lab .tit-help{font-size:.9em;opacity:.87}
    .tit-lab [hidden]{display:none!important}
  </style>
  <div class="tit-lab">
    <header class="bench-header">
      <div><p class="eyebrow">BANCADA 02 · QUÍMICA E CONTROLE</p><h2>Titulação ácido-base</h2>
      <p>Dosagem por micropassos e identificação do ponto de equivalência em ambiente simulado.</p></div>
      <p><strong>SIMULAÇÃO DIGITAL</strong> · Soluções ideais a 25 °C; sem reagentes ou equipamento conectado.</p>
    </header>
    <section class="panel controls">
      <h3>Configurar experiência</h3>
      <p>10,00 mL de ácido acético + 40,00 mL de água; NaOH 0,20 mol/L; seringa de 20 mL.</p>
      <div class="tit-settings">
        <label data-x="conc-control">Concentração do ácido: <strong data-x="conc-value">0,10 mol/L</strong>
          <input data-x="conc" type="range" min="0.05" max="0.25" step="0.01" value="0.10" aria-label="Concentração do ácido acético">
        </label>
        <label>Vazão simulada: <strong data-x="rate-value">0,40 mL/s</strong>
          <input data-x="rate" type="range" min="0.05" max="1" step="0.05" value="0.40" aria-label="Vazão simulada">
        </label>
        <label>Ruído do pH: <strong data-x="noise-value">±0,00</strong>
          <input data-x="noise" type="range" min="0" max="0.1" step="0.01" value="0" aria-label="Amplitude do ruído simulado de pH">
        </label>
      </div>
      <div class="tit-mode">
        <label for="tit-hidden">Modo concentração oculta</label><input id="tit-hidden" data-x="hidden" type="checkbox">
        <button class="btn" type="button" data-x="new" hidden>Nova amostra oculta</button>
      </div>
      <p class="tit-help">Alterar concentração, modo ou ruído inicia uma nova experiência; vazão pode ser alterada durante a execução.</p>
      <div class="actions">
        <button type="button" class="btn" data-x="start">Iniciar</button>
        <button type="button" class="btn" data-x="pause" disabled>Pausar</button>
        <button type="button" class="btn" data-x="reset">Reiniciar</button>
        <button type="button" class="btn" data-x="csv">Exportar CSV</button>
      </div>
      <p class="tit-status" role="status" data-x="status">Pronto para dosar.</p>
    </section>
    <section class="metric-grid">
      <div class="metric"><span>pH medido</span><strong data-x="ph">3,23</strong></div>
      <div class="metric"><span>NaOH adicionado</span><strong data-x="volume">0,000 mL</strong></div>
      <div class="metric"><span>Micropassos</span><strong data-x="steps">0</strong></div>
      <div class="metric"><span>Curso do êmbolo</span><strong data-x="travel">0,00 mm</strong></div>
      <div class="metric"><span>Equivalência detectada</span><strong data-x="eq">—</strong></div>
      <div class="metric"><span data-x="calc-label">Equivalência teórica</span><strong data-x="theory">5,00 mL</strong></div>
    </section>
    <div class="visual-grid">
      <section class="panel">
        <h3>Béquer e seringa</h3>
        <svg class="tit-apparatus" viewBox="0 0 400 330" role="img" aria-label="Ilustração da seringa dosadora e do béquer com indicador simulado">
          <defs><linearGradient id="tit-glass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#cbd5e1" stop-opacity=".2"/><stop offset=".55" stop-color="#cbd5e1" stop-opacity=".05"/><stop offset="1" stop-color="#cbd5e1" stop-opacity=".2"/></linearGradient></defs>
          <path d="M50 28 h90 M63 23 h64 M75 28 v20 h40 V28" fill="none" stroke="#8294a8" stroke-width="3"/>
          <rect x="62" y="48" width="66" height="183" rx="7" fill="url(#tit-glass)" stroke="#8294a8" stroke-width="3"/>
          <rect data-x="syr-liquid" x="66" y="56" width="58" height="168" rx="3" fill="#67c4e1" fill-opacity=".7"/>
          <g data-x="plunger"><path d="M70 51 h50 M95 18 v30 M76 18 h38" fill="none" stroke="#8294a8" stroke-width="5"/></g>
          <path d="M86 231 v15 h18 v-15 M95 246 v20" fill="none" stroke="#8294a8" stroke-width="3"/>
          <g stroke="#8294a8" stroke-width="1"><path d="M116 65 h10 M116 100 h10 M116 135 h10 M116 170 h10 M116 205 h10"/></g>
          <text x="139" y="56" fill="currentColor" font-size="11">20 mL</text><text x="139" y="222" fill="currentColor" font-size="11">0 mL</text>
          <path d="M95 267 q55 -12 92 15 q0 -44 13 -55" stroke="#67c4e1" stroke-dasharray="5 4" stroke-width="2" fill="none" data-x="dose-line" opacity=".1"/>
          <path d="M202 95 h157 l-7 13 v159 q0 19 -19 19 h-107 q-19 0 -19 -19 V108 z" fill="url(#tit-glass)" stroke="#8294a8" stroke-width="3"/>
          <clipPath id="tit-beaker-clip"><path d="M210 110 h139 v157 q0 16 -16 16 h-107 q-16 0 -16 -16 z"/></clipPath>
          <rect data-x="beaker-liquid" x="210" y="185" width="139" height="100" fill="#dce7e9" clip-path="url(#tit-beaker-clip)"/>
          <g stroke="#8294a8" stroke-width="1"><path d="M330 150 h17 M330 185 h17 M330 220 h17 M330 255 h17"/></g>
          <g fill="currentColor" font-size="12"><text x="281" y="74" text-anchor="middle">Fenolftaleína</text><text data-x="indicator-text" x="281" y="302" text-anchor="middle">Incolor</text></g>
        </svg>
        <p class="tit-help">Êmbolo: TR8x2 (avanço 2 mm/volta), 200 passos/volta, 16 micropassos, diâmetro interno 19,13 mm. Cada micropasso simula <strong>${fmt(MICROLITERS_PER_MICROSTEP,4)} µL</strong>.</p>
      </section>
      <section class="panel tit-chart"><h3>Curva de titulação · pH</h3><canvas class="chart" data-x="ph-chart" role="img" aria-label="Gráfico do pH medido em função do volume de base"></canvas><p class="tit-help">Linha amarela tracejada: equivalência detectada por pico de derivada, após confirmação.</p></section>
      <section class="panel tit-chart"><h3>Derivada · dpH/dV</h3><canvas class="chart" data-x="der-chart" role="img" aria-label="Gráfico da derivada de pH por volume"></canvas><p class="tit-help">Diferença central entre quatro incrementos de volume, aplicada aos valores de pH medidos.</p></section>
    </div>
    <section class="panel tit-unknown" data-x="unknown-panel" hidden>
      <h3>Desafio: estime a concentração</h3>
      <p>Use a equivalência detectada: C<sub>ácido</sub> = C<sub>base</sub> · V<sub>eq</sub> / V<sub>ácido</sub>. Use os volumes na mesma unidade; não use os 40 mL de água para calcular os mols originais.</p>
      <label>Minha estimativa (mol/L): <input data-x="guess" type="number" min="0.05" max="0.25" step="0.001" placeholder="0,100">
      <button class="btn" type="button" data-x="reveal" disabled>Conferir estimativa</button></label>
      <p role="status" data-x="feedback"></p>
    </section>
    <section class="panel equations">
      <h3>O que estou vendo</h3>
      <p>O deslocamento virtual do êmbolo adiciona quantidades discretas de base. O béquer muda de cor numa aproximação da viragem do indicador; o gráfico mostra o pH medido e a segunda curva destaca a maior taxa de mudança de pH em relação ao volume. Compare a equivalência detectada com o valor teórico ou descubra a concentração no modo oculto.</p>
      <h3>O que construir na bancada real</h3>
      <p>Conceito: seringa e motor de passo com transmissão TR8x2, suporte mecânico, béquer, sensor de pH devidamente calibrado e mistura homogênea. Qualquer ensaio com substâncias reais exige supervisão docente, avaliação de segurança, EPI adequado e procedimentos do laboratório. O simulador não comanda esse conjunto, não substitui calibração e não fornece instruções práticas de manuseio de reagentes.</p>
      <h3>Como o modelo calcula pH</h3>
      <p>Ka = 1,75 × 10<sup>−5</sup> · Kw = 1,00 × 10<sup>−14</sup>. Resolve numericamente uma única equação em toda a titulação:</p>
      <p><strong>[H⁺] + [Na⁺] = Kw/[H⁺] + C<sub>T</sub> Ka/(Ka + [H⁺])</strong></p>
      <p> C<sub>T</sub> = n<sub>ácido</sub>/V<sub>total</sub>; [Na⁺] = n<sub>base</sub>/V<sub>total</sub>; pH = −log<sub>10</sub>[H⁺]. Próximo da equivalência o pH não é necessariamente 7, porque o ácido acético é fraco e o acetato sofre hidrólise.</p>
      <p>O volume teórico na equivalência é n<sub>ácido</sub>/C<sub>NaOH</sub>. A curva medida é amostrada a cada ≈0,025 mL. A coloração da fenolftaleína é uma aproximação visual da faixa de viragem entre pH 8,2 e 10.</p>
      <p>Limitações: não representa atividades químicas, temperatura variável, atraso de mistura, resposta real de eletrodo de pH ou tolerâncias físicas da seringa.</p>
    </section>
  </div>`;
  const q=(name)=>root.querySelector(`[data-x="${name}"]`);
  const model=new TitrationModel();
  const device=new SimulatorDevice(model);
  device.connect();
  let running=false, disposed=false, raf=0, last=0, lastRender=0, revealed=false, rafDirty=true;
  const status=text=>{q('status').textContent=text;};
  function controls() {
    q('start').disabled=running||device.read().done;
    q('pause').disabled=!running;
  }
  function render() {
    const s=device.read();
    q('ph').textContent=fmt(s.pHMedido);
    q('volume').textContent=fmt(s.volumeMl,3)+' mL';
    q('steps').textContent=fmt(s.microsteps,0);
    q('travel').textContent=fmt(s.travelMm,2)+' mm';
    q('eq').textContent=s.equivalenceDetectedMl===null?'A detectar':fmt(s.equivalenceDetectedMl,3)+' mL';
    q('calc-label').textContent=s.hidden?'Concentração estimada':'Equivalência teórica';
    q('theory').textContent=s.hidden?(s.equivalenceDetectedMl===null?'—':fmt(concentrationFromEquivalence(s.equivalenceDetectedMl),3)+' mol/L'):fmt(s.theoreticalEquivalenceMl,3)+' mL';
    const y=56+168*(1-s.remainingMl/20), height=224-y;
    q('syr-liquid').setAttribute('y',String(y));q('syr-liquid').setAttribute('height',String(Math.max(0,height)));
    q('plunger').setAttribute('transform',`translate(0 ${168*(s.volumeMl/20)})`);
    const beakerHeight=100+40*s.volumeMl/20;
    q('beaker-liquid').setAttribute('y',String(285-beakerHeight));
    q('beaker-liquid').setAttribute('height',String(beakerHeight));
    const c=s.indicator;
    q('beaker-liquid').setAttribute('fill',`rgb(${Math.round(220+32*c)},${Math.round(231-152*c)},${Math.round(233-58*c)})`);
    q('indicator-text').textContent=c<.1?'Incolor':c<.7?'Rosa claro':'Rosa intenso';
    q('dose-line').setAttribute('opacity',running?'0.9':'0.1');
    chart(q('ph-chart'),s.points,'pHMedido',{eq:s.equivalenceDetectedMl});
    let lo=Math.min(0,...s.derivatives.map(d=>d.dpHdV)), hi=Math.max(1,...s.derivatives.map(d=>d.dpHdV));
    lo=Math.floor(lo/5)*5;hi=Math.ceil(hi/5)*5;
    chart(q('der-chart'),s.derivatives,'dpHdV',{yMin:lo,yMax:hi,eq:s.equivalenceDetectedMl,color:'#e879a0'});
    q('reveal').disabled=s.equivalenceDetectedMl===null;
    if(s.done&&running){device.stop();running=false;status('Dosagem concluída: seringa no limite de micropassos.');controls();}
  }
  // Ao chamar frame, o primeiro argumento chega como now. Siga esse nome até a próxima operação.
  function frame(now){
    if(disposed)return;
    if(running)device.tick(last?Math.min(.2,Math.max(0,(now-last)/1000)):0);
    last=now;
    if(rafDirty||(running&&now-lastRender>70)){
      rafDirty=false; lastRender=now; render();
    }
    raf=requestAnimationFrame(frame);
  }
  function pause(){
    device.stop();running=false;controls();rafDirty=true;
  }
  function newExperiment({newUnknown=false}={}){
    pause(); revealed=false;
    q('feedback').textContent='';q('guess').value='';
    const hidden=q('hidden').checked;
    q('conc-control').hidden=hidden;q('new').hidden=!hidden;q('unknown-panel').hidden=!hidden;
    model.configure({
      ...(hidden?{}:{concentration:Number(q('conc').value)}),
      noise:Number(q('noise').value),rateMlSec:Number(q('rate').value),hidden,newUnknown
    });
    q('conc-value').textContent=fmt(Number(q('conc').value))+' mol/L';
    q('noise-value').textContent='±'+fmt(model.noise);
    q('rate-value').textContent=fmt(model.rateMlSec)+' mL/s';
    controls();status(hidden?'Amostra oculta pronta.':'Pronto para dosar.');rafDirty=true;
  }
  q('start').addEventListener('click',()=>{if(device.read().done)return;device.start();running=true;last=0;status('Dosando NaOH virtual.');controls();rafDirty=true;});
  q('pause').addEventListener('click',()=>{pause();status('Experiência pausada.');});
  q('reset').addEventListener('click',()=>{pause();device.reset();revealed=false;q('feedback').textContent='';q('guess').value='';controls();status('Experiência zerada.');rafDirty=true;});
  q('conc').addEventListener('input',()=>newExperiment());
  q('noise').addEventListener('input',()=>newExperiment());
  q('rate').addEventListener('input',()=>{ model.rateMlSec=Number(q('rate').value);q('rate-value').textContent=fmt(model.rateMlSec)+' mL/s';});
  q('hidden').addEventListener('change',()=>{if(q('hidden').checked&&Number(q('noise').value)===0)q('noise').value='0.03';newExperiment({newUnknown:q('hidden').checked});});
  q('new').addEventListener('click',()=>newExperiment({newUnknown:true}));
  q('reveal').addEventListener('click',()=>{
    const v=q('guess').valueAsNumber, s=device.read();
    if(s.equivalenceDetectedMl===null||!Number.isFinite(v)||v<.05||v>.25){q('feedback').textContent='Informe uma estimativa entre 0,05 e 0,25 mol/L.';return;}
    revealed=true;
    q('feedback').textContent=`Concentração sorteada: ${fmt(model.concentration,3)} mol/L · Seu erro absoluto: ${fmt(Math.abs(v-model.concentration),3)} mol/L.`;
  });
  q('csv').addEventListener('click',()=>{
    const s=device.read();
    const columns=['micropassos','volume_naoh_ml','ph_medido','dpH_dV','equivalencia_detectada_ml','concentracao_acido_mol_L'];
    const derivatives=new Map(s.derivatives.map(d=>[d.volumeMl,d.dpHdV]));
    const rows=s.points.map(p=>({
      micropassos:p.microsteps,volume_naoh_ml:p.volumeMl.toFixed(6),
      ph_medido:p.pHMedido.toFixed(6),dpH_dV:derivatives.has(p.volumeMl)?derivatives.get(p.volumeMl).toFixed(6):'',
      equivalencia_detectada_ml:s.equivalenceDetectedMl===null?'':s.equivalenceDetectedMl.toFixed(6),
      concentracao_acido_mol_L:s.hidden&&!revealed?'':model.concentration.toFixed(4)
    }));
    exportCSV('titulacao-simulada.csv',rows,columns);
  });
  let observer;
  if(typeof ResizeObserver!=='undefined'){
    observer=new ResizeObserver(()=>{rafDirty=true;});
    observer.observe(root);
  } else window.addEventListener('resize',resize);
  function resize(){rafDirty=true;}
  render();controls();raf=requestAnimationFrame(frame);
  return ()=>{disposed=true;device.stop();cancelAnimationFrame(raf);observer?.disconnect();window.removeEventListener('resize',resize);root.innerHTML='';};
}
