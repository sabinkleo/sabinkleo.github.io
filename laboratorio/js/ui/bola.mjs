import {BolaModel,STEP,PLATE,LQR} from '../physics/bola.mjs';
import {SimulatorDevice} from '../device/simulator.mjs';
import {exportCSV} from './common.mjs';

const fmt=(v,n=2)=>Number(v).toLocaleString('pt-BR',{maximumFractionDigits:n,minimumFractionDigits:n});
const makeMetric=(id,label,unit='')=>`<div class="metric"><span>${label}</span><strong id="${id}">0</strong><small>${unit}</small></div>`;
// Ao chamar svgPath, o primeiro argumento chega como points. Siga esse nome até a próxima operação.
function svgPath(points,fx,fy){return points.map((p,i)=>`${i?'L':'M'} ${fx(p).toFixed(1)} ${fy(p).toFixed(1)}`).join(' ');}
export default function mount(root){
 const model=new BolaModel(),device=new SimulatorDevice(model);
 device.connect();
 root.innerHTML=`
 <section class="bola-bench" aria-label="Bancada 3: bola e placa">
  <header class="bench-header"><div><span class="bola-chip">SIMULAÇÃO</span><h2>03 · Bola e placa</h2><p>Estabilize uma esfera sobre uma placa 165 × 105 mm: LQR discreto e filtro de Kalman a 200 Hz.</p></div><div class="actions"><button class="btn" data-action="run">▶ Iniciar</button><button class="btn" data-action="pause">Ⅱ Pausar</button><button class="btn" data-action="reset">↻ Reiniciar</button><button class="btn" data-action="csv">↓ Exportar CSV</button></div></header>
  <div class="metric-grid bola-metrics">
     ${makeMetric('bola-err','Erro instantâneo','mm')}
     ${makeMetric('bola-rms','Erro RMS','mm')}
     ${makeMetric('bola-angle','Inclinação X | Y','graus')}
     ${makeMetric('bola-drop','Perdas observadas','%')}
     ${makeMetric('bola-time','Tempo simulado','s')}
  </div>
  <div class="visual-grid bola-visual">
    <section class="panel"><h3>Placa vista de cima</h3><p class="bola-hint">Toque na placa para escolher um alvo. Use a lemniscata para ver o seguimento em movimento.</p>
      <div class="bola-plate-wrap"><svg class="bola-plate" viewBox="-88 -60 176 120" role="img" aria-label="Placa com posição real, estimativa de Kalman e alvo">
       <defs><pattern id="bola-grid-pattern" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M 10 0 H 0 V 10" fill="none" stroke="#7792ad" stroke-width=".3" opacity=".32"/></pattern></defs>
       <rect x="-82.5" y="-52.5" width="165" height="105" rx="2" fill="#151f30" stroke="#6681a2" stroke-width=".8"/>
       <rect x="-82.5" y="-52.5" width="165" height="105" rx="2" fill="url(#bola-grid-pattern)"/>
       <path d="M -82.5 0 H 82.5 M 0 -52.5 V 52.5" stroke="#aabed0" opacity=".44" stroke-width=".3" stroke-dasharray="2 2"/>
       <path id="bola-route-path" stroke="#a9a2ff" stroke-width=".65" opacity=".55" fill="none" stroke-dasharray="2 2"/>
       <path id="bola-trail" stroke="#3fd5ce" stroke-width=".7" opacity=".6" fill="none"/>
       <g id="bola-target"><circle r="4.8" fill="none" stroke="#ffd76d" stroke-width=".7"/><path d="M -7 0 H 7 M0 -7 V7" stroke="#ffd76d" stroke-width=".55"/></g>
       <circle id="bola-estimate" r="4.8" fill="none" stroke="#d2a4fa" stroke-dasharray="1 1" stroke-width=".8"/>
       <circle id="bola-ball" r="3.7" fill="#48dcd4" stroke="#cbfffc" stroke-width=".45"/>
       <rect id="bola-hit" x="-82.5" y="-52.5" width="165" height="105" rx="2" fill="transparent" tabindex="0" role="button" aria-label="Clique para definir alvo; use as setas para mover; Enter para centralizar"/>
       <g fill="#acc1d8" font-size="3.2"><text x="0" y="58" text-anchor="middle">165 mm (X)</text><text x="-87" y="0" transform="rotate(-90,-87,0)" text-anchor="middle">105 mm (Y)</text></g>
       </svg></div>
      <div class="bola-legend"><span><i class="bola-dot real"></i> Real</span><span><i class="bola-dot alvo"></i> Alvo</span><span><i class="bola-dot kf"></i> Kalman</span></div>
      <div class="actions"><button class="btn" data-action="center">Centralizar</button><button class="btn" data-action="step">Degrau X +40 mm</button><button class="btn" data-action="route" aria-pressed="false">∞ Lemniscata</button><button class="btn" data-action="kick">Perturbar</button></div>
    </section>
    <section class="panel"><h3>Resposta temporal</h3><p class="bola-hint">Últimos 10 segundos: posição real, referência e estimativa. O erro e as inclinações são calculados com a dinâmica, não com animação de trajetória.</p><canvas class="chart bola-chart" id="bola-chart" aria-label="Gráfico de posição em função do tempo" role="img"></canvas><div class="bola-legend"><span>X real (azul)</span><span>Y real (verde)</span><span>Referências (tracejado)</span><span>Estimativa (roxo)</span></div><p class="bola-readout" id="bola-xyz" aria-live="polite">Pronto.</p></section>
  </div>
  <section class="panel"><h3>Condições da bancada</h3><div class="controls bola-controls">
   <label>Atraso de atuação <output id="bola-delay-value">30 ms</output><input aria-label="Atraso de atuação" data-opt="delayMs" type="range" min="0" max="40" step="5" value="30"></label>
   <label>Zona morta <output id="bola-dead-value">0,5°</output><input aria-label="Zona morta angular" data-opt="deadzoneDeg" type="range" min="0" max="2" step=".1" value=".5"></label>
   <label>Ruído da posição <output id="bola-noise-value">0,8 mm</output><input aria-label="Ruído da medição" data-opt="noiseMm" type="range" min="0" max="5" step=".1" value=".8"></label>
   <label>Perda de medições <output id="bola-loss-value">3%</output><input aria-label="Perda de medições" data-opt="lossPct" type="range" min="0" max="25" step="1" value="3"></label>
  </div><p class="bola-hint">Compensação para atraso e zona morta modelados. Ao perder medida, o Kalman prevê em vez de inventar uma observação.</p></section>
  <section class="panel equations"><h3>O que estou vendo</h3><p><strong>Planta:</strong> ẋ=v, v̇=(5/7)g sin(θ). Esfera maciça, rolamento sem escorregar, sem amortecimento; inclinação limitada a ±12°, velocidade angular máx. 180°/s. Integração ZOH 5 ms.</p><p><strong>LQR:</strong> u = −K(x̂−r) + feedforward; K = [${LQR.K.map(v=>v.toFixed(8)).join(', ')}]. Riccati discreta iterada ${LQR.iterations} vezes (resíduo ${LQR.residual.toExponential(2)}).</p><p><strong>Kalman:</strong> prevê posição/velocidade usando inclinação real, corrige pelo erro da medida de posição e sua variância. Atraso simulado em fila de comandos de 5 ms.</p><p><strong>Experimentos:</strong> degrau +40 mm, perturbação de velocidade, lemniscata x=35 sin(2πt/6), y=17,5 sin(4πt/6). Compare erro RMS e inclinação.</p><h3>O que construir na bancada real</h3><p>Placa rígida 165 × 105 mm sobre dois eixos de inclinação, esfera, dois atuadores de baixa tensão, sensor de posição em 2D, controlador e alimentação adequados. Na primeira etapa, fixe a placa horizontal e calibre posição e inclinação; depois valide o sentido dos eixos, os limites mecânicos e somente então ensaie o controle em baixa velocidade sob supervisão.</p><p><strong>Limites:</strong> modelo didático independente por eixo. Não reproduz atrito estático, folga, acoplamento mecânico, sensores ou atuadores reais. A borda é limitada/rebatida no modelo. Não use os ganhos diretamente em hardware.</p></section>
 </section>`;
 const $=q=>root.querySelector(q), byId=id=>$(`#${id}`);
 const trail=byId('bola-trail'), routePath=byId('bola-route-path'), hit=byId('bola-hit'), plate=$('.bola-plate'), canvas=byId('bola-chart');
 const outputMap={delayMs:['bola-delay-value',' ms'],deadzoneDeg:['bola-dead-value','°'],noiseMm:['bola-noise-value',' mm'],lossPct:['bola-loss-value','%']};
 let frame,last=performance.now(),visualTime=0,samples=[],lastLogged=-1,disposed=false;
 let lastReadout=0, current=model.snapshot();
 const push=s=>{if(s.t>lastLogged+0.049){samples.push(s);lastLogged=s.t;if(samples.length>30000)samples.shift();}};
 function toggleRoute(){model.setRoute(!model.route);$('[data-action=route]').setAttribute('aria-pressed',String(model.route));}
 function syncButtons(){ $('[data-action=run]').disabled=device.running; $('[data-action=pause]').disabled=!device.running; }
 function graph(){
  const dpr=window.devicePixelRatio||1, w=Math.max(1,canvas.clientWidth), h=Math.max(1,canvas.clientHeight);
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
  const ctx=canvas.getContext('2d');if(!ctx)return;
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);ctx.fillStyle='#111b29';ctx.fillRect(0,0,w,h);
  const pad={l:40,r:12,t:12,b:28}, width=w-pad.l-pad.r,height=h-pad.t-pad.b;
  const tmax=Math.max(10,current.t), tmin=tmax-10, min=-85,max=85;
  const fx=t=>pad.l+(t-tmin)/10*width,fy=v=>pad.t+(max-v)/(max-min)*height;
  ctx.font='11px system-ui';ctx.strokeStyle='#35465b';ctx.fillStyle='#a6bacf';ctx.lineWidth=.65;
  [-80,-40,0,40,80].forEach(v=>{let y=fy(v);ctx.beginPath();ctx.moveTo(pad.l,y);ctx.lineTo(w-pad.r,y);ctx.stroke();ctx.fillText(String(v),3,y+4);});
  for(let i=0;i<=5;i++){let t=tmin+2*i,x=fx(t);ctx.beginPath();ctx.moveTo(x,pad.t);ctx.lineTo(x,h-pad.b);ctx.stroke();ctx.fillText(t.toFixed(0)+'s',x-10,h-8);}
  // O filtro mantém em series os itens que passam pelo teste. O que acontece se nenhum passar?
  const series=samples.filter(s=>s.t>=tmin);
  const lines=[['targetX','#79b8ff',[4,4]],['targetY','#6bd6c4',[4,4]],['estimatedX','#bf99ed',[2,3]],['estimatedY','#bf99ed',[2,3]],['x','#79b8ff',[]],['y','#6bd6c4',[]]];
  for(const [key,color,dash] of lines){
   ctx.setLineDash(dash);ctx.lineWidth=dash.length?1.05:1.7;ctx.strokeStyle=color;ctx.beginPath();
   for(let i=0;i<series.length;i++){const x=fx(series[i].t),y=fy(series[i][key]);i?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();
  }ctx.setLineDash([]);
 }
 function render(){
  current=device.read()||model.snapshot();push(current);
  byId('bola-ball').setAttribute('cx',current.x);byId('bola-ball').setAttribute('cy',-current.y);
  byId('bola-estimate').setAttribute('cx',current.estimatedX);byId('bola-estimate').setAttribute('cy',-current.estimatedY);
  byId('bola-target').setAttribute('transform',`translate(${current.targetX} ${-current.targetY})`);
  trail.setAttribute('d',svgPath(samples.slice(-100),p=>p.x,p=>-p.y));
  routePath.setAttribute('d',model.route?svgPath(Array.from({length:101},(_,i)=>({x:35*Math.sin(2*Math.PI*i/100),y:17.5*Math.sin(4*Math.PI*i/100)})),p=>p.x,p=>-p.y):'');
  byId('bola-err').textContent=fmt(current.errorMm);byId('bola-rms').textContent=fmt(current.rmsMm);byId('bola-angle').textContent=`${fmt(current.rollDeg,1)} | ${fmt(current.pitchDeg,1)}`;byId('bola-drop').textContent=fmt(current.lossPct,1);byId('bola-time').textContent=fmt(current.t,1);
  if(current.t-lastReadout>.2||!device.running){byId('bola-xyz').textContent=`Real: (${fmt(current.x)}, ${fmt(current.y)}) mm · Estimado: (${fmt(current.estimatedX)}, ${fmt(current.estimatedY)}) mm · Alvo: (${fmt(current.targetX)}, ${fmt(current.targetY)}) mm · Borda: ${current.edgeContacts}`;lastReadout=current.t;}
  graph();syncButtons();
 }
 const action=e=>{
  let key=e.target.closest('[data-action]')?.dataset.action;if(!key)return;
  if(key==='run')device.start();
  if(key==='pause')device.stop();
  if(key==='reset'){device.reset();samples=[];lastLogged=-1;lastReadout=0;$('[data-action=route]').setAttribute('aria-pressed','false');}
  if(key==='csv')exportCSV('bola-placa-simulacao.csv',samples.length?samples:[model.snapshot()]);
  if(key==='center'){model.setTarget(0,0);$('[data-action=route]').setAttribute('aria-pressed','false');}
  if(key==='step'){model.setTarget(40,0);$('[data-action=route]').setAttribute('aria-pressed','false');}
  if(key==='route')toggleRoute();
  if(key==='kick')model.perturb(45,-30);
  render();
 };
 const input=e=>{
  let opt=e.target.dataset.opt;if(!(opt in outputMap))return;
  let val=+e.target.value;model.configure({[opt]:val});
  const[id,unit]=outputMap[opt];byId(id).textContent=fmt(val,UnitDigits(opt))+unit;
 };
 function UnitDigits(opt){return opt==='noiseMm'||opt==='deadzoneDeg'?1:0;}
 function activateTarget(x,y){model.setTarget(x,y);$('[data-action=route]').setAttribute('aria-pressed','false');render();}
 const pointer=e=>{let pt=plate.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const m=plate.getScreenCTM();if(!m)return;pt=pt.matrixTransform(m.inverse());activateTarget(pt.x,-pt.y);};
 const keydown=e=>{let map={ArrowLeft:[-5,0],ArrowRight:[5,0],ArrowUp:[0,5],ArrowDown:[0,-5],Enter:[0,0]};if(!map[e.key])return;e.preventDefault();if(e.key==='Enter')activateTarget(0,0);else{let r=model.reference(),d=map[e.key];activateTarget(r.x+d[0],r.y+d[1]);}};
 root.addEventListener('click',action);root.addEventListener('input',input);hit.addEventListener('pointerdown',pointer);hit.addEventListener('keydown',keydown);
 function run(now){if(disposed)return;const dt=Math.min(.1,Math.max(0,(now-last)/1000));last=now;device.tick(dt);visualTime+=dt;if(visualTime>1/30){visualTime=0;render();}frame=requestAnimationFrame(run);}
 function resizer(){graph();}window.addEventListener('resize',resizer);
 render();frame=requestAnimationFrame(run);
 return()=>{disposed=true;cancelAnimationFrame(frame);device.stop();root.removeEventListener('click',action);root.removeEventListener('input',input);hit.removeEventListener('pointerdown',pointer);hit.removeEventListener('keydown',keydown);window.removeEventListener('resize',resizer);};
}
