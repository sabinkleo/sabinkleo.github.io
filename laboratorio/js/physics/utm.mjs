// export torna a função disponível a outros módulos. A chamada é que executa o corpo entre chaves.
// Unidades SI na óptica; N, mm e MPa na mecânica.
export const GEOMETRY = Object.freeze({ widthMm:3.18, thicknessMm:3.2, lengthMm:25.4, modulusMPa:2300, stressOpticPaInv:78e-12 });
export const AREA_MM2=GEOMETRY.widthMm*GEOMETRY.thicknessMm;
export const MAX_STRESS_MPA=15;
export const MAX_FORCE_N=MAX_STRESS_MPA*AREA_MM2;
export const FAULT_FORCE_N=900;
export const STEPS_PER_MM=200*16*(60/20)/2;
export const CHANNELS_NM=Object.freeze([415,445,480,515,555,590,630,680]);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export function intensity(stressMPa,wavelengthNm,angleDeg=45,stressOpticPaInv=GEOMETRY.stressOpticPaInv){
  if(!Number.isFinite(stressMPa)||!Number.isFinite(wavelengthNm)||wavelengthNm<=0||!Number.isFinite(angleDeg)||!Number.isFinite(stressOpticPaInv)||stressOpticPaInv<0) throw new RangeError("Valor óptico inválido");
  const retardation=stressOpticPaInv*(GEOMETRY.thicknessMm/1000)*stressMPa*1e6;
  return Math.sin(2*angleDeg*Math.PI/180)**2 * Math.sin(Math.PI*retardation/(wavelengthNm*1e-9))**2;
}
export function response(stressMPa,complianceMmPerN=0.002,modulusMPa=GEOMETRY.modulusMPa){
  if(!Number.isFinite(stressMPa)||stressMPa<0||stressMPa>MAX_STRESS_MPA+1e-9||!Number.isFinite(complianceMmPerN)||complianceMmPerN<0||!Number.isFinite(modulusMPa)||modulusMPa<=0) throw new RangeError("Parâmetro mecânico fora do regime elástico");
  const forceN=AREA_MM2*stressMPa, strain=stressMPa/modulusMPa;
  const sampleMm=strain*GEOMETRY.lengthMm, machineMm=forceN*complianceMmPerN;
  const crossheadMm=sampleMm+machineMm;
  const correctedMm=crossheadMm-machineMm;
  return {forceN,stressMPa,strain,sampleMm,machineMm,crossheadMm,correctedMm,
    apparentMPa:stressMPa>0?stressMPa/(crossheadMm/GEOMETRY.lengthMm):null,
    correctedMPa:stressMPa>0?stressMPa/(correctedMm/GEOMETRY.lengthMm):null,
    steps:Math.round(crossheadMm*STEPS_PER_MM)};
}
export function wavelengthRGB(nm){
  // Aproximação visual, não uma resposta colorimétrica calibrada.
  let r=0,g=0,b=0;
  if(nm<440){r=(440-nm)/60;b=1}
  else if(nm<490){g=(nm-440)/50;b=1}
  else if(nm<510){g=1;b=(510-nm)/20}
  else if(nm<580){r=(nm-510)/70;g=1}
  else if(nm<645){r=1;g=(645-nm)/65}
  else r=1;
  const factor=nm<420?(0.3+0.7*(nm-380)/40):nm>645?.3+.7*(780-nm)/135:1;
  return [r,g,b].map(v=>clamp(v*factor,0,1));
}
export function spectrum(stressMPa,angleDeg=45,stressOpticPaInv=GEOMETRY.stressOpticPaInv){
  return CHANNELS_NM.map(wavelengthNm=>({wavelengthNm,intensity:intensity(stressMPa,wavelengthNm,angleDeg,stressOpticPaInv),rgb:wavelengthRGB(wavelengthNm)}));
}
export function fringeRGB(stressMPa,angleDeg=45,stressOpticPaInv=GEOMETRY.stressOpticPaInv){
  const acc=[0,0,0],den=[0,0,0];
  for(const ch of spectrum(stressMPa,angleDeg,stressOpticPaInv)) for(let j=0;j<3;j++){acc[j]+=ch.rgb[j]*ch.intensity;den[j]+=ch.rgb[j]}
  return acc.map((v,j)=>Math.round(255*(den[j]?v/den[j]:0)**0.55));
}
export class UTMModel {
  constructor(){this.compliance=0.002;this.angle=45;this.targetStress=0;this.rate=3;this.modulusMPa=GEOMETRY.modulusMPa;this.stressOpticPaInv=GEOMETRY.stressOpticPaInv;this.reset()}
  reset(){this.elapsed=0;this.stress=0;this.targetStress=5;this.status="PRONTO";this.cellFault=false;this.faultReason="";this.history=[]}
  configure(opts={}){
    if("compliance" in opts && Number.isFinite(opts.compliance))this.compliance=clamp(opts.compliance,0,0.02);
    if("angle" in opts && Number.isFinite(opts.angle))this.angle=clamp(opts.angle,0,90);
    if("targetStress" in opts && Number.isFinite(opts.targetStress))this.targetStress=clamp(opts.targetStress,0,MAX_STRESS_MPA);
    if("modulusMPa" in opts && Number.isFinite(opts.modulusMPa))this.modulusMPa=clamp(opts.modulusMPa,1000,4000);
    if("stressOpticPaInv" in opts && Number.isFinite(opts.stressOpticPaInv))this.stressOpticPaInv=clamp(opts.stressOpticPaInv,20e-12,150e-12);
    if("rate" in opts && Number.isFinite(opts.rate))this.rate=clamp(opts.rate,0.1,15);
  }
  estop(){if(this.status!=="FAULT"){this.status="E-STOP";this.faultReason="Parada de emergência simulada";this.targetStress=this.stress}}
  injectCellFault(){this.cellFault=true;this.status="FAULT";this.faultReason="Célula de carga indisponível / leitura inválida";this.targetStress=this.stress}
  checkMeasuredForce(forceN){if(!Number.isFinite(forceN)||Math.abs(forceN)>=FAULT_FORCE_N){this.status="FAULT";this.cellFault=!Number.isFinite(forceN);this.faultReason="Célula inválida ou limiar de 900 N atingido";this.targetStress=this.stress;return false}return true}
  step(dt){
    if(!Number.isFinite(dt)||dt<0) return this.snapshot();
    if(["E-STOP","FAULT"].includes(this.status))return this.snapshot();
    dt=Math.min(dt,0.2);this.elapsed+=dt;
    const delta=this.targetStress-this.stress, step=this.rate*dt;
    this.stress=clamp(this.stress+Math.sign(delta)*Math.min(Math.abs(delta),step),0,MAX_STRESS_MPA);
    if(!this.checkMeasuredForce(response(this.stress,this.compliance,this.modulusMPa).forceN))return this.snapshot();
    this.status=this.stress>=MAX_STRESS_MPA-1e-9?"LIMITE ELÁSTICO":Math.abs(this.targetStress-this.stress)<1e-8?"ESTÁVEL":"ENSAIO";
    const snap=this.snapshot();
    if(!this.history.length||this.elapsed-this.history.at(-1).time>=0.08){this.history.push({time:this.elapsed,...response(this.stress,this.compliance,this.modulusMPa),modulusMPa:this.modulusMPa,stressOpticPaInv:this.stressOpticPaInv,angle:this.angle,compliance:this.compliance,I555:intensity(this.stress,555,this.angle,this.stressOpticPaInv)});if(this.history.length>4000)this.history.shift()}
    return snap;
  }
  snapshot(){
    const r=response(this.stress,this.compliance,this.modulusMPa);
    return {...r,time:this.elapsed,status:this.status,targetStress:this.targetStress,angle:this.angle,compliance:this.compliance,modulusMPa:this.modulusMPa,stressOpticPaInv:this.stressOpticPaInv,measuredForceN:this.cellFault?null:r.forceN,reason:this.faultReason,spectrum:spectrum(this.stress,this.angle,this.stressOpticPaInv),fringeRGB:fringeRGB(this.stress,this.angle,this.stressOpticPaInv)};
  }
}
