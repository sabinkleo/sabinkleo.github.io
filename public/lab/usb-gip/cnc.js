'use strict';
// A hypothetical stop starting at a selected sample. Never feeds back into the capture.
function trial(rows,i,model,ms,load,estimate,contact){
  const r=rows[i], dt=i?r.t-rows[i-1].t:0;
  if(r.code||!dt||dt<0||rows[i-1].code)return {reason:'Escolha duas amostras válidas consecutivas.'};
  if(!r.delta)return {reason:'Eixo parado. Selecione uma amostra em movimento.'};
  const direction=Math.sign(r.delta), v=Math.abs(r.delta)*10/dt;
  const permit=model.directionalState(direction,contact!=='right',contact!=='left',contact==='both');
  if(permit!=='allow')return {reason:permit==='fault'?'Ambos os limites abertos. Ensaio bloqueado.':'Limite aberto no sentido do movimento.'};
  const start=r.counter/100, target=start+direction*12;
  if(target<0||target>100)return {reason:'Alvo fora do curso de 100 mm.'};
  const delay=ms/1000;
  const lead=model.stoppingDistance(v,estimate,delay);
  const coast=Math.max(0,12-lead);
  // Leia a transformação de um único item dentro de map. O conjunto dos resultados forma points.
  const points=model.trajectory(v,load,delay).map(p=>({
    t:coast/v+p.t,x:start+direction*(coast+p.x)
  }));
  const end=points.at(-1);
  const observed=model.estimateDeceleration(v,0,end.t-coast/v-delay);
  return {start,target,v,direction,lead,cut:start+direction*coast,points,
    end:end.x,error:(end.x-target)*direction,next:model.ema(estimate,observed,0.4)};
}
if(typeof module!=='undefined')module.exports=trial;
