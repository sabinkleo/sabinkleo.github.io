// Bancada 3: ball-and-plate, unidades mm, s, rad. Modelo didático, não bancada real.
export const STEP = 1/200, PLATE = Object.freeze({width:165,height:105}), MAX_ANGLE=12*Math.PI/180, MAX_RATE=Math.PI, G_ROLL=5/7*9810, DAMP=0;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const deg=a=>a*180/Math.PI;
const round=(v,n=3)=>+v.toFixed(n);
const a=Math.exp(-DAMP*STEP), h=DAMP===0?STEP:(1-a)/DAMP, kPos=DAMP===0?STEP*STEP/2:(STEP-h)/DAMP;
// ZOH exato do modelo linearizado: p' = v; v' = G_ROLL*theta (planta ideal sem amortecimento).
export const A=[[1,h],[0,a]], B=[G_ROLL*kPos,G_ROLL*h];
const mm=(A,B)=>A.map(row=>B[0].map((_,i)=>row.reduce((s,v,j)=>s+v*B[j][i],0)));
const trans=M=>M[0].map((_,i)=>M.map(r=>r[i]));
// DARE iterativa estacionária, 2 estados e 1 entrada.
// P = Q + AᵀPA - AᵀPB(R+BᵀPB)⁻¹BᵀPA; K = (R+BᵀPB)⁻¹ BᵀPA.
export function discreteLQR(qPos=1,qVel=.035,r=50000) {
 const Q=[[qPos,0],[0,qVel]], Bt=[B], Bc=B.map(v=>[v]), At=trans(A);
 // Leia a transformação de um único item dentro de map. O conjunto dos resultados forma P.
 let P=Q.map(r=>r.slice()), iter=0, residual=Infinity, K=[0,0];
 for(;iter<100000;iter++){
  const APA=mm(mm(At,P),A), BP=mm(Bt,P), d=r+mm(BP,Bc)[0][0], BPA=mm(BP,A)[0];
  K=BPA.map(v=>v/d);
  const APB=mm(mm(At,P),Bc).map(row=>row[0]);
  const next=APA.map((row,i)=>row.map((v,j)=>Q[i][j]+v-APB[i]*K[j]));
  residual=Math.max(...next.flatMap((row,i)=>row.map((v,j)=>Math.abs(v-P[i][j]))));
  P=next;
  if(residual<1e-10)break;
 }
 if(iter>=100000 || !Number.isFinite(K[0])) throw Error('DARE não convergiu');
 return {K,P,Q,R:r,iterations:iter+1,residual};
}
export const LQR=Object.freeze(discreteLQR());
// Kalman por eixo, medição H=[1,0]; covariância de ruído do processo (aceleração) e posição.
function kalmanPredict(k,angle){
 const acc=G_ROLL*Math.sin(angle);
 k.x=[A[0][0]*k.x[0]+A[0][1]*k.x[1]+kPos*acc,a*k.x[1]+h*acc];
 const qAccel=120**2, g=[.5*STEP**2,STEP], pp=mm(mm(A,k.P),trans(A));
 k.P=pp.map((row,i)=>row.map((v,j)=>v+qAccel*g[i]*g[j]+(i===j?1e-10:0)));
}
// Ao chamar kalmanUpdate, o primeiro argumento chega como k. Siga esse nome até a próxima operação.
function kalmanUpdate(k,z,sigma){
 const r=Math.max(.03,sigma)**2, P=k.P, s=P[0][0]+r, gain=[P[0][0]/s,P[1][0]/s], e=z-k.x[0];
 k.x=k.x.map((v,i)=>v+gain[i]*e);
 // Atualização Joseph mantém a covariância simétrica e sem deriva.
 const H=[[1,0]], I_KH=[[1-gain[0],0],[-gain[1],1]], J=mm(mm(I_KH,P),trans(I_KH));
 k.P=J.map((row,i)=>row.map((v,j)=>v+gain[i]*r*gain[j]));
 return gain;
}
function random(seed){let s=(seed>>>0)||1;return()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return(s>>>0)/4294967296;};}
export function lemniscata(t){
 const w=2*Math.PI/6, p=w*t;
 return {x:35*Math.sin(p),y:17.5*Math.sin(2*p),vx:35*w*Math.cos(p),vy:35*w*Math.cos(2*p),ax:-35*w*w*Math.sin(p),ay:-70*w*w*Math.sin(2*p)};
}
export class BolaModel {
 constructor(opts={}){this.options={delayMs:30,deadzoneDeg:.5,noiseMm:.8,lossPct:3,seed:123456,...opts};this.reset();}
 reset(){
  this.t=0;this.remainder=0;this.target={x:0,y:0};this.route=false;this.routeStart=0;this.ball=[{p:0,v:0,angle:0,cmd:0},{p:0,v:0,angle:0,cmd:0}];this.kalman=this.ball.map(b=>({x:[b.p,b.v],P:[[1,0],[0,100]],gain:[0,0]}));this.rng=random(this.options.seed);this.delayQueue=[[],[]];this.lastDrop=false;this.lastMeasure=[0,0];this.samples=0;this.dropCount=0;this.edgeContacts=0;this.errorSum=0;this.history=[];
 }
 configure(options={}){
  const o=this.options;
  if(Number.isFinite(options.delayMs))o.delayMs=clamp(options.delayMs,0,40);
  if(Number.isFinite(options.deadzoneDeg))o.deadzoneDeg=clamp(options.deadzoneDeg,0,2);
  if(Number.isFinite(options.noiseMm))o.noiseMm=clamp(options.noiseMm,0,5);
  if(Number.isFinite(options.lossPct))o.lossPct=clamp(options.lossPct,0,25);
 }
 setTarget(x,y){this.route=false;this.target={x:clamp(x,-PLATE.width/2+3,PLATE.width/2-3),y:clamp(y,-PLATE.height/2+3,PLATE.height/2-3)};}
 setRoute(on){if(on&&!this.route){this.routeStart=this.t;this.route=true;}else if(!on){let r=this.reference();this.target={x:r.x,y:r.y};this.route=false;}}
 reference(){return this.route?lemniscata(this.t-this.routeStart):{...this.target,vx:0,vy:0,ax:0,ay:0};}
 perturb(dx=30,dy=0){this.ball[0].v=clamp(this.ball[0].v+dx,-200,200);this.ball[1].v=clamp(this.ball[1].v+dy,-200,200);}
 step(dt=STEP){if(!Number.isFinite(dt)||dt<=0)return this.snapshot();this.remainder+=dt;while(this.remainder+1e-10>=STEP){this.fixedStep();this.remainder-=STEP;}return this.snapshot();}
 fixedStep(){
  const o=this.options, ref=this.reference(), delayN=Math.round(o.delayMs/1000/STEP);
  this.lastDrop=this.rng()<o.lossPct/100;this.samples++;if(this.lastDrop)this.dropCount++;
  // commands começa sem itens. Procure um push para descobrir como a lista cresce.
  let commands=[];
  for(let i=0;i<2;i++){
   const ball=this.ball[i],k=this.kalman[i], q=this.delayQueue[i];
   if(!this.lastDrop){
    // Ruído gaussiano via Box–Muller, semente determinística para replay.
    const z=ball.p+o.noiseMm*Math.sqrt(-2*Math.log(Math.max(1e-12,this.rng())))*Math.cos(2*Math.PI*this.rng());
    this.lastMeasure[i]=z;k.gain=kalmanUpdate(k,z,o.noiseMm);
   }
   const p=i?ref.y:ref.x, v=i?ref.vy:ref.vx, acc=i?ref.ay:ref.ax;
   // Compensação antecipada de atraso conhecido pelo estimador + feedforward da referência.
   const tau=delayN*STEP;
   const ff=(acc+DAMP*v)/G_ROLL;
   const errPos=(p+v*tau+.5*acc*tau*tau)-(k.x[0]+k.x[1]*tau);
   const errVel=(v+acc*tau)-k.x[1];
   let desired=clamp(LQR.K[0]*errPos+LQR.K[1]*errVel+ff,-MAX_ANGLE,MAX_ANGLE);
   // Inversão estática da zona morta: mantém zona real no atuador, aplica compensação conhecida.
   const dz=o.deadzoneDeg*Math.PI/180;
   const cmd=clamp(desired+(Math.abs(desired)>1e-7?Math.sign(desired)*dz:0),-MAX_ANGLE,MAX_ANGLE);
   ball.cmd=cmd;q.push(cmd);
   const delayed=q.length>delayN?q.shift():0;
   while(q.length>delayN)q.shift();
   const effective=Math.sign(delayed)*Math.max(0,Math.abs(delayed)-dz);
   ball.angle=clamp(ball.angle+clamp(effective-ball.angle,-MAX_RATE*STEP,MAX_RATE*STEP),-MAX_ANGLE,MAX_ANGLE);
   // Planta não linear: aceleração de esfera maciça em rolamento sem escorregar.
   const drive=G_ROLL*Math.sin(ball.angle), prevV=ball.v;
   ball.v=a*prevV+h*drive;ball.p+=h*prevV+kPos*drive;
   const limit=(i?PLATE.height:PLATE.width)/2-3;
   if(Math.abs(ball.p)>limit){ball.p=clamp(ball.p,-limit,limit);ball.v*=-.12;this.edgeContacts++;}
   kalmanPredict(k,ball.angle);commands.push(ball.cmd);
  }
  this.t+=STEP;
  const r=this.reference(), error=Math.hypot(this.ball[0].p-r.x,this.ball[1].p-r.y);this.errorSum+=error**2;
  if(this.samples%10===0){this.history.push(this.snapshot());if(this.history.length>2400)this.history.shift();}
 }
 snapshot(){
  const r=this.reference(), [x,y]=this.ball, [kx,ky]=this.kalman;
  return {t:round(this.t,4),x:round(x.p),y:round(y.p),vx:round(x.v),vy:round(y.v),targetX:round(r.x),targetY:round(r.y),estimatedX:round(kx.x[0]),estimatedY:round(ky.x[0]),estimatedVx:round(kx.x[1]),estimatedVy:round(ky.x[1]),measuredX:round(this.lastMeasure[0]),measuredY:round(this.lastMeasure[1]),rollDeg:round(deg(x.angle)),pitchDeg:round(deg(y.angle)),commandXDeg:round(deg(x.cmd)),commandYDeg:round(deg(y.cmd)),errorMm:round(Math.hypot(x.p-r.x,y.p-r.y)),rmsMm:round(Math.sqrt(this.errorSum/Math.max(this.samples,1))),lossPct:round(100*this.dropCount/Math.max(this.samples,1)),dropped:this.lastDrop?1:0,edgeContacts:this.edgeContacts,route:this.route?1:0,delayMs:this.options.delayMs,noiseMm:this.options.noiseMm,deadzoneDeg:this.options.deadzoneDeg, configuredLossPct:this.options.lossPct};
 }
}
export default BolaModel;
