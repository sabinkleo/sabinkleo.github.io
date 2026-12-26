import {getLlama,LlamaChatSession} from 'node-llama-cpp';
import {readFileSync,appendFileSync} from 'node:fs';
const src=readFileSync('public/lab/usb-gip/factory.js','utf8').split('  function crc')[0];
const tests={
  A:'decodeAB([0,3]) devolve null',
  B:'manual(Array(24).fill(1)) devolve 16777215',
  C:'decodeAB(null) devolve null sem lançar exceção',
  D:'manual([0,1]) devolve null',
  E:'edges(0,4) gera exatamente quatro estados',
  F:'decodeAB([0,2,3,1,0]) vale -4',
  G:'manual(Array(24).fill(2)) devolve null',
  H:'decodeAB([0,1,0]) vale 2'
};
const start=performance.now();
const llama=await getLlama({gpu:false,build:'never'});
const model=await llama.loadModel({modelPath:process.argv[2]});
const ctx=await model.createContext({contextSize:4096,threads:4});
const grammar=await llama.createGrammarForJsonSchema({type:'object',properties:{
  ...Object.fromEntries(Object.keys(tests).map(k=>[k,{enum:['sim','nao']}])),
  proposta:{type:'string',minLength:20,maxLength:400}
}});
const session=new LlamaChatSession({contextSequence:ctx.getSequence()});
const prompt='Analise este JavaScript. Cada afirmação corresponde ao comportamento atual? Responda JSON, A até H com sim ou nao. No campo proposta, descreva em português uma melhoria ausente com nome de função, implementação e teste com valor esperado.\n'+src+'\n'+JSON.stringify(tests);
const out=JSON.parse(await session.prompt(prompt,{grammar,temperature:0,maxTokens:650,seed:42}));
const expected=['sim','nao','nao','sim','nao','sim','sim','nao'];
// O filtro mantém em correct os itens que passam pelo teste. O que acontece se nenhum passar?
const correct=Object.keys(tests).filter((k,i)=>out[k]===expected[i]);
const result={model:process.argv[3],correct:correct.length,passed:correct,seconds:Math.round((performance.now()-start)/1000),peakMiB:Math.round(process.resourceUsage().maxRSS/1024),out};
console.log('BENCH',JSON.stringify(result));
if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,'    '+JSON.stringify(result)+'\n');
await llama.dispose();
