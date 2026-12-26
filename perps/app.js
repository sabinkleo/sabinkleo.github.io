import {parseCsv,simulate,defaults} from '../bot/perps/engine.mjs';
import {equityChart} from '../assets/equity-chart.mjs';
const $=id=>document.getElementById(id);
const USDT=v=>Number(v).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const fmtP=v=>(v>0?'+':'')+USDT(v)+'%';
const fmtDate=t=>new Intl.DateTimeFormat('pt-BR',{
  day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',
  timeZone:'America/Sao_Paulo'}).format(t);
const cache=new Map();
const dataFile=p=> '../bot/history/'+p+'-60m-2025-11-20_2026-11-19.csv';
const range=['leverage','riskPct','marginPct','stopPct','takePct','feePct','fundingPct'];
const fields=['pair','strategy','direction','periodDays',...range,'scaleIn'];
let current=null,loading=0,pending=0;
const axisDate=(t,mode)=>mode==='hora'?new Intl.DateTimeFormat('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:'America/Sao_Paulo'}).format(t):new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'2-digit',timeZone:'America/Sao_Paulo'}).format(t);
const updateChart=equityChart($('chart'),$('chart-description'),{keys:['perp','hold'],labels:['Perps','Spot'],colors:['#ddff42','#58d9e2'],formatTime:axisDate,formatValue:USDT,describe:point=>fmtDate(point.t)+' · Perps '+USDT(point.perp)+' USDT · Spot '+USDT(point.hold)+' USDT · '+current.summary.hours.toLocaleString('pt-BR')+' candles simulados. Último candle histórico: '+fmtDate(current.summary.end-3600000)+'.'});
function inputs(){
  const p={...defaults};
  // O for…of percorre os valores de fields. Em cada volta, key representa um deles.
  for(const key of fields){
    const input=$(key);
    p[key]=key==='scaleIn'?input.checked:(range.includes(key)||key==='periodDays'?Number(input.value):input.value);
  }
  return p;
}
function updateLabels(){
  for(const name of range)
    $(name+'-out').textContent=USDT(Number($(name).value)).replace(/,00$/,'')+
      (name==='leverage'?'×':'%');
}
async function candles(pair){
  if(cache.has(pair))return cache.get(pair);
  const promise=(async()=>{
    // A execução deste trecho espera o resultado da promessa antes de atribuir um valor a response.
    const response=await fetch(dataFile(pair),{signal:AbortSignal.timeout(30000)});
    if(!response.ok)throw Error('CSV '+pair+' indisponível (HTTP '+response.status+')');
    const text=await response.text();
    const rows=parseCsv(text);
    if(rows.length!==8760)throw Error('Histórico incompleto ('+rows.length+'/8760 candles)');
    return rows;
  })();
  cache.set(pair,promise);
  try{return await promise;}catch(err){cache.delete(pair);throw err;}
}
function setSign(id,val){
  const node=$(id);node.textContent=fmtP(val);
  node.classList.remove('good','bad','neutral');
  node.classList.add(val>0?'good':val<0?'bad':'neutral');
}
async function recalc(){
  const id=++loading;
  $('error').textContent='Carregando e recalculando...';
  $('simulate').disabled=true;
  try{
    const opts=inputs(),bars=await candles($('pair').value);
    if(id!==loading)return;
    const out=simulate(bars,opts);
    if(id!==loading)return;
    current=out;
    $('equity').textContent=USDT(out.summary.patrimonio)+' USDT';
    setSign('ret',out.summary.retornoPct);setSign('hold',out.summary.holdPct);
    $('dd').textContent=USDT(out.summary.drawdownPct)+'%';
    $('trades').textContent=out.summary.executions.toLocaleString('pt-BR');
    $('fees').textContent=USDT(out.summary.taxas);
    $('funding').textContent=(out.summary.funding>0?'+':'')+USDT(out.summary.funding);
    $('liqs').textContent=out.summary.liquidations;
    $('exposure').textContent=USDT(out.summary.exposurePct)+'%';
    const rows=out.events.slice(-18).reverse();
    $('log').replaceChildren();
    if(!rows.length){
      const tr=document.createElement('tr'),td=document.createElement('td');
      td.colSpan=4;td.textContent='Nenhuma execução neste período.';tr.append(td);$('log').append(tr);
    }
    for(const e of rows){
      const tr=document.createElement('tr');
      for(const v of [fmtDate(e.t),e.kind,USDT(e.price),Number(e.qty).toPrecision(5)]){
        const td=document.createElement('td');td.textContent=v;tr.append(td);
      }
      $('log').append(tr);
    }
    updateChart(out.curve);
    $('error').textContent='';
  }catch(e){
    if(id!==loading)return;
    $('error').textContent=e.message||'Falha inesperada ao simular.';
    console.error(e);
  }finally{
    if(id===loading)$('simulate').disabled=false;
  }
}
for(const name of fields){
  const element=$(name);
  element.addEventListener('input',()=>{
    updateLabels();
    clearTimeout(pending);
    pending=setTimeout(recalc,180);
  });
  element.addEventListener('change',()=>{
    updateLabels();
    clearTimeout(pending);
    pending=setTimeout(recalc,80);
  });
}
$('simulate').addEventListener('click',()=>{clearTimeout(pending);recalc();});
updateLabels();
recalc();
