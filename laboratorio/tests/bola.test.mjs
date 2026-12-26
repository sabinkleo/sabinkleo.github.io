import {test} from 'node:test';import assert from 'node:assert/strict';
import {BolaModel,STEP,PLATE,MAX_ANGLE,MAX_RATE,G_ROLL,DAMP,A,B,LQR,discreteLQR,lemniscata} from '../js/physics/bola.mjs';
const trials=[123456,42,7];
test('DARE real convergiu, ganhos positivos e equação Riccati independente',()=>{
 assert.equal(DAMP,0);assert.deepEqual(A,[[1,STEP],[0,1]]);assert.deepEqual(B,[G_ROLL*STEP**2/2,G_ROLL*STEP]);
 assert.ok(LQR.iterations>0 && LQR.residual<1e-8);
 const {P,Q,R,K}=LQR,d=R+B.reduce((sum,b,i)=>sum+B.reduce((s,bj,j)=>s+b*P[i][j]*bj,0),0);
 const pa=Array.from({length:2},(_,j)=>B.reduce((sum,b,i)=>sum+B.reduce((s,_,k)=>s+b*P[i][k]*A[k][j],0),0));
 for(let i=0;i<2;i++)for(let j=0;j<2;j++){
  let apa=A.reduce((sum,_,k)=>sum+A.reduce((s,_,l)=>s+A[k][i]*P[k][l]*A[l][j],0),0);
  assert.ok(Math.abs(P[i][j]-(Q[i][j]+apa-pa[i]*pa[j]/d))<1e-7);
 }
 assert.ok(K.every(k=>k>0));assert.notDeepEqual(discreteLQR(2,.035,50000).K,K);
});
test('200Hz fixed-step: partição temporal independente e 30ms de atraso',()=>{
 const a=new BolaModel({noiseMm:0,lossPct:0}),b=new BolaModel({noiseMm:0,lossPct:0});
 a.setTarget(40,0);b.setTarget(40,0);
 for(let i=0;i<6;i++)a.step(STEP);
 assert.equal(a.snapshot().rollDeg,0);a.step(STEP);assert.ok(a.snapshot().rollDeg>0);
 b.step(7*STEP);assert.deepEqual(a.snapshot(),b.snapshot());
 for(let i=0;i<100;i++)a.step(STEP);for(let i=0;i<20;i++)b.step(5*STEP);assert.deepEqual(a.snapshot(),b.snapshot());
});
test('degrau 40mm: assentamento <2,5s, overshoot <10%, erro final <1mm; 3 seeds padrão',()=>{
 // O for…of percorre os valores de trials. Em cada volta, seed representa um deles.
 for(const seed of trials){const m=new BolaModel({seed});m.setTarget(40,0);const rows=[];
 for(let i=0;i<1200;i++)rows.push(m.step(STEP));
 let settle=rows.find(s=>s.t>0&&rows.slice(rows.indexOf(s)).every(s=>s.errorMm<1));
 let overshoot=Math.max(0,(Math.max(...rows.map(s=>s.x))-40)/40*100),error=rows.at(-1).errorMm;
 assert.ok(settle && settle.t<2.5);assert.ok(overshoot<10);assert.ok(error<1);
 console.log(JSON.stringify({seed,degrau_mm:40,settle_s:settle.t,overshoot_pct:overshoot,erro_final_mm:error,perdas_pct:rows.at(-1).lossPct}));
 }
});
test('lemniscata a=35mm T=6s: RMS <4 mm inclusive transiente; 3 seeds',()=>{
 for(const seed of trials){const m=new BolaModel({seed});m.setRoute(true);let ss=0,n=0;
 for(let i=0;i<4800;i++){const r=m.step(STEP);if(i>=1200){ss+=r.errorMm**2;n++;}}
 let rms=Math.sqrt(ss/n),overall=m.snapshot().rmsMm;
 assert.ok(rms<4);assert.ok(overall<4);
 console.log(JSON.stringify({seed,lemniscata_amplitude_mm:35,periodo_s:6,rms_estacionario_mm:rms,rms_total_mm:overall}));
 }
 assert.ok(Math.abs(lemniscata(1.5).x-35)<1e-8);assert.deepEqual(Object.keys(lemniscata(0)),['x','y','vx','vy','ax','ay']);
});
test('limites de placa, servo ±12° e 180°/s, toque, perturbação e perdas',()=>{
 const m=new BolaModel();m.setTarget(500,-500);assert.equal(m.target.x,PLATE.width/2-3);assert.equal(m.target.y,-PLATE.height/2+3);
 const before=m.ball[0].v;m.perturb(12,-20);assert.equal(m.ball[0].v,before+12);
 let prev=[0,0];for(let k=0;k<1600;k++){m.step(STEP);for(let i=0;i<2;i++){let b=m.ball[i];assert.ok(Math.abs(b.angle)<=MAX_ANGLE+1e-10);assert.ok(Math.abs(prev[i]-b.angle)<=MAX_RATE*STEP+1e-10);assert.ok(Math.abs(b.p)<=(i?PLATE.height:PLATE.width)/2-3+1e-10);prev[i]=b.angle;}}
 assert.ok(m.dropCount>0);assert.ok(m.samples>0);const snap=m.snapshot();assert.ok(Object.values(snap).every(Number.isFinite));
 assert.ok(m.kalman.every(k=>k.P[0][0]>0&&k.P[1][1]>0));m.reset();assert.equal(m.t,0);assert.equal(m.history.length,0);
});
