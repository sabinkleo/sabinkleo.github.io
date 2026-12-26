// export torna a função disponível a outros módulos. A chamada é que executa o corpo entre chaves.
// Single-bit adaptation of CircuitVerse modules {And,Or,Xor,Nand,Nor,Xnor,Not}Gate.js
// MIT, c7444b93971ccf2ceb2d2df20ede88afbf02b72e; see CircuitVerse-LICENSE.txt.
// CircuitVerse's simulation queue and drawing infrastructure are not imported.
export const gates=['AND','OR','XOR','NAND','NOR','XNOR','NOT'];
export function gate(type,a,b=0) {
  if(![a,b].every(v=>v===0||v===1)||!gates.includes(type))throw Error('Entrada lógica inválida');
  switch(type) {
    case 'AND': return (a&b)>>>0;
    case 'OR': return (a|b)>>>0;
    case 'XOR': return a^b;
    case 'NAND': return (~(a&b)>>>0)&1;
    case 'NOR': return (~(a|b)>>>0)&1;
    case 'XNOR': return (~(a^b)>>>0)&1;
    case 'NOT': return (~a>>>0)&1;
  }
}
export const halfAdder=(a,b)=>({sum:gate('XOR',a,b),carry:gate('AND',a,b)});
export function truthTable(type) {
  return (type==='NOT'?[[0,0],[1,0]]:[[0,0],[0,1],[1,0],[1,1]]).map(([a,b])=>({a,b: type==='NOT'?null:b,y:gate(type,a,b)}));
}
