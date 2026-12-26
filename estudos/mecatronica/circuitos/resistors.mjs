// Ideal DC resistive networks, no component heating or transient model.
const parallel=(a,b)=>1/(1/a+1/b);
export function solve(topology,voltage,resistances) {
  if(!Number.isFinite(voltage)||voltage<0||voltage>1000||!Array.isArray(resistances)||resistances.length!==3||resistances.some(r=>!Number.isFinite(r)||r<=0||r>1e9))throw Error('Informe valores positivos de resistência e tensão entre 0 e 1000 V.');
  const [a,b,c]=resistances;
  let eq, currents;
  switch(topology){
    case 'series':eq=a+b+c;currents=[voltage/eq,voltage/eq,voltage/eq];break;
    case 'parallel':eq=1/(1/a+1/b+1/c);currents=[voltage/a,voltage/b,voltage/c];break;
    case 'mixed':{const p=parallel(b,c);eq=a+p;const i=voltage/eq,v=i*p;currents=[i,v/b,v/c];break;}
    case 'mixed2':{eq=parallel(a+b,c);const i=voltage/(a+b);currents=[i,i,voltage/c];break;}
    default:throw Error('Topologia desconhecida.');
  }
  // Leia a transformação de um único item dentro de map. O conjunto dos resultados forma drops.
  const drops=currents.map((i,j)=>i*resistances[j]);
  const power=currents.map((i,j)=>i*drops[j]);
  return {eq,total:voltage/eq,currents,drops,power,totalPower:voltage*voltage/eq};
}
