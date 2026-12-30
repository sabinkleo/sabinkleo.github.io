export const checks = [
  ['Oferta e página dizem a mesma coisa?','Compare a promessa do anúncio com o título e a primeira tela da página.'],
  ['Página explica região e condições relevantes?','Confira onde você atende, disponibilidade e condições reais.'],
  ['CTA principal aparece e é legível no celular?','Teste a primeira tela e o tamanho do botão em um telefone.'],
  ['Link de contato chega ao destino esperado?','Abra o destino e confirme o canal comercial; não envie a mensagem.'],
  ['Formulário próprio passou por teste autorizado com confirmação?','Teste seu próprio formulário com dados de teste e confirmação aceita.'],
  ['Meta de conversão está definida e validada?','Confira o evento correto e como distinguir contato de venda.']
];
const answerTypes=new Set(['yes','no','unknown','na']);
export function checklist(answers){
  if(!Array.isArray(answers)||answers.length!==checks.length||answers.some(x=>!answerTypes.has(x)))throw new Error('Respostas inválidas.');
  return {confirmed:answers.filter(x=>x==='yes').length,applicable:answers.filter(x=>x!=='na').length,failed:answers.flatMap((x,i)=>x==='no'?[i]:[]),unknown:answers.flatMap((x,i)=>x==='unknown'?[i]:[])};
}
function numeric(raw,name,integer=false){
  if(raw===''||raw===null||raw===undefined)return null;
  if(typeof raw!=='number' && (typeof raw!=='string'||!/^\d+(?:\.\d+)?$/.test(raw)))throw new Error(name+': informe um número não negativo.');
  const n=Number(raw);
  if(!Number.isFinite(n)||n<0||(integer&&!Number.isSafeInteger(n)))throw new Error(name+': informe '+(integer?'um número inteiro':'um número válido')+' não negativo.');
  return n;
}
const ratio=(n,d,why)=>n===null||d===null?{value:null,reason:'dado não preenchido'}:d===0?{value:null,reason:why}:!Number.isFinite(n/d)?{value:null,reason:'valor fora do intervalo de cálculo'}:{value:n/d,reason:null};
export function calculate(raw){
  const spend=numeric(raw.spend,'Gasto');
  const contacts=numeric(raw.contacts,'Contatos',true);
  const qualified=numeric(raw.qualified,'Oportunidades',true);
  const customers=numeric(raw.customers,'Clientes',true);
  const revenue=numeric(raw.revenue,'Receita');
  if((contacts!==null&&qualified!==null&&qualified>contacts)||(qualified!==null&&customers!==null&&customers>qualified)||(contacts!==null&&customers!==null&&customers>contacts))throw new Error('Em uma mesma coorte, clientes ≤ oportunidades qualificadas ≤ contatos. Confira os períodos e dados.');
  return {cpl:ratio(spend,contacts,'sem contatos'),cpql:ratio(spend,qualified,'sem oportunidades'),customerCost:ratio(spend,customers,'sem clientes'),qualification:ratio(qualified,contacts,'sem contatos'),conversion:ratio(customers,qualified,'sem oportunidades'),roas:ratio(revenue,spend,'gasto zero')};
}
const money=n=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n);
const percent=n=>new Intl.NumberFormat('pt-BR',{style:'percent',maximumFractionDigits:2}).format(n);
const multiple=n=>new Intl.NumberFormat('pt-BR',{maximumFractionDigits:2}).format(n)+'×';
const resultLabels=[['cpl','Custo por contato',money],['cpql','Custo por oportunidade',money],['customerCost','Custo de mídia por cliente',money],['qualification','Qualificação',percent],['conversion','Conversão oportunidade → cliente',percent],['roas','ROAS atribuído',multiple]];
function node(tag,text){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;}
if(typeof document!=='undefined'){
 const fields=document.querySelector('#check-fields');
 const cf=document.querySelector('#check-form');
 const checkResult=document.querySelector('#check-result');
 const values=[['unknown','Ainda não testei'],['yes','Sim, conferido'],['no','Não funciona / não está adequado'],['na','Não se aplica']];
 for(const [i,[question]] of checks.entries()){
   const box=node('fieldset'),legend=node('legend',question),label=node('label','Resultado'),select=node('select');select.id='answer-'+i;select.name='answer-'+i;label.htmlFor=select.id;
   for(const [v,txt] of values){const opt=node('option',txt);opt.value=v;select.append(opt);}
   box.append(legend,label,select);fields.append(box);
 }
 cf.addEventListener('submit',e=>{
   e.preventDefault();const a=checks.map((_,i)=>cf.elements['answer-'+i].value);const r=checklist(a);
   checkResult.replaceChildren(node('strong',r.applicable===0?'Nenhuma verificação aplicável':r.confirmed+' de '+r.applicable+' verificações confirmadas.'));
   for(const [group,label] of [[r.failed,'Não está adequado'],[r.unknown,'Falta verificar']]){
     if(!group.length)continue;checkResult.append(node('h3',label));const list=node('ul');for(const i of group)list.append(node('li',checks[i][1]));checkResult.append(list);
   }
   if(!r.failed.length&&!r.unknown.length&&r.applicable>0)checkResult.append(node('p','Etapas aplicáveis conferidas. Isso não comprova taxa de conversão ou venda.'));
 });
 cf.addEventListener('reset',()=>{checkResult.textContent='Responda às perguntas. Ainda não testei é diferente de falha.';});
 const form=document.querySelector('#cost-form'),costResult=document.querySelector('#cost-result');
 function renderCost(){
   try{
     if(Array.from(form.querySelectorAll('input')).some(el=>el.validity.badInput))throw new Error('Confira os números preenchidos.');
     const data=calculate(Object.fromEntries(new FormData(form)));
     const dl=node('dl');for(const [key,label,fmt] of resultLabels){const entry=data[key];dl.append(node('dt',label),node('dd',entry.value===null?'Não calculável ('+entry.reason+')':fmt(entry.value)));}
     costResult.replaceChildren(dl);costResult.classList.remove('error');
   }catch(err){costResult.textContent=err.message;costResult.classList.add('error');}
 }
 form.addEventListener('submit',e=>{e.preventDefault();renderCost();});
 form.addEventListener('reset',()=>{costResult.textContent='Preencha os dados para calcular.';costResult.classList.remove('error');});
 document.querySelector('#example').addEventListener('click',()=>{Object.assign(form.elements.spend,{value:'300'});form.elements.contacts.value='12';form.elements.qualified.value='6';form.elements.customers.value='2';form.elements.revenue.value='900';renderCost();});
}
