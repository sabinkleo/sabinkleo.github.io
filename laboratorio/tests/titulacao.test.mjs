// Aqui test vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import test from 'node:test';
import assert from 'node:assert/strict';
import {solvePH, KA, KW, equivalenceVolumeMl, MICROLITERS_PER_MICROSTEP, ML_PER_MICROSTEP, MM_PER_MICROSTEP, TitrationModel, concentrationFromEquivalence, indicatorFraction} from '../js/physics/titulacao.mjs';
const near=(x,target,tol)=>assert.ok(Math.abs(x-target)<=tol,`${x} != ${target} ±${tol}`);
for (const [vol, expected] of [[0,3.23],[2.5,4.76],[5,8.51],[10,12.22]]) test(`Aceite: ${vol} mL => pH ${expected}`,()=>near(solvePH(.1,vol),expected,.03));
test('Equivalência estequiométrica 0,10M = 5mL',()=>near(equivalenceVolumeMl(.1),5,1e-12));
test('Balanço de cargas residual para faixa toda',()=>{
  for(const m of [.05,.1,.25]) for (let v=0;v<=20;v+=.1) {
    const h=10**(-solvePH(m,v)), ct=m*10/(50+v), na=.2*v/(50+v);
    assert.ok(Math.abs(h+na-KW/h-ct*KA/(KA+h))<1e-12);
  }
});
test('Resolução geométrica de micromovimento',()=>{
  near(MICROLITERS_PER_MICROSTEP,.1796,.0001); near(MM_PER_MICROSTEP,.000625,1e-12);
});
test('Fração indicador monotônica e saturada',()=>{
 assert.equal(indicatorFraction(8.1),0); assert.equal(indicatorFraction(10),1); near(indicatorFraction(9.1),.5,1e-12);
});
test('Validação de entradas',()=>{for(const v of [-1,21,NaN]) assert.throws(()=>solvePH(.1,v)); assert.throws(()=>solvePH(.3,0));});
test('Modelo: degraus discretos, limite seringa e reset',()=>{
 const m=new TitrationModel({random:()=>.5}); m.step(1000); const s=m.snapshot();
 assert.ok(s.volumeMl<=20 && s.volumeMl>19.9998); assert.equal(s.done,true);
 near(s.volumeMl,s.microsteps*ML_PER_MICROSTEP,1e-12);
 m.reset(); assert.equal(m.snapshot().volumeMl,0); assert.equal(m.snapshot().points.length,1);
});
test('Pico da derivada mede equivalência nos extremos e no centro',()=>{
 for(const concentration of [.05,.1,.25]) {
  const m=new TitrationModel({concentration,random:()=>.5});
  m.step(1000); const s=m.snapshot();
  assert.notEqual(s.equivalenceDetectedMl,null);
  near(s.equivalenceDetectedMl,equivalenceVolumeMl(concentration),.05);
  near(concentrationFromEquivalence(s.equivalenceDetectedMl),concentration,.001);
 }
});
test('Modo oculto não entrega concentração teórica nem V_eq',()=>{
 const m=new TitrationModel({hidden:true,newUnknown:true, random:()=>.5}); m.step(1000); const s=m.snapshot();
 assert.equal(s.acidM,null); assert.equal(s.theoreticalEquivalenceMl,null); assert.ok(s.points.every(p=>!('pH' in p)));
});
test('Ruído determinístico: limite de 0,10 pH e pico confirmado',()=>{
 let i=0; const random=()=>((i++*16807)%2147483647)/2147483647;
 const m=new TitrationModel({concentration:.1,noise:.1,random}); m.step(1000);
 const s=m.snapshot(); assert.ok(s.points.every(p=>Math.abs(p.pH-p.pHMedido)<=.10000000001)); near(s.equivalenceDetectedMl,5,.07);
});
test('Particionamento de tempo conserva número de micropassos',()=>{
 const a=new TitrationModel({rateMlSec:.4,random:()=>.5}), b=new TitrationModel({rateMlSec:.4,random:()=>.5});
 a.step(10);for(let i=0;i<100;i++) b.step(.1); assert.equal(a.snapshot().microsteps,b.snapshot().microsteps);
});
