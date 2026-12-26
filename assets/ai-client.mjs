// Aqui catalogs vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import {catalogs, extract, localResult, valid} from './ai-contract.mjs';
export {extract};
export async function ask(p,display){
  if(!valid(p)) throw new Error('Unsupported diagnostic signals');
  display(localResult(p),'local');
}
export function anglesText(result){
  return result.angles.map(a=>[a.name,a.observable_friction,a.concrete_offer,a.whatsapp_hook].join('\n')).join('\n\n');
}
// Public catalog intents never send free text or invent a technical vertical.
export function catalogRoute(text, lang='en'){
  const words=String(text).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().split(/[^\p{L}\p{N}]+/u);
  const has=(terms)=>terms.some(term=>words.includes(term));
  const pt=lang==='pt';
  if(has(['venda','vendas','sales','lead','leads','conversao','conversion','faturamento','revenue','agendamento','whatsapp','clientes','customers'])) return {href:'/raio-x-vendas/',label:pt?'Raio-X de Vendas':'Sales diagnostics (PT)'};
  if(has(['estoque','inventory','stock','etiqueta','etiquetas'])) return {href:'/n1/',label:pt?'Núcleo N1 — estoque':'N1 — inventory (PT)'};
  if(has(['noticia','noticias','news','pesquisa','research','observatorio','observatory'])) return {href:pt?'/observatorio/':'/en/observatory/',label:pt?'Observatório':'Observatory'};
  if(has(['criativo','criativos','creative','design','portfolio'])) return {href:'/klein/',label:pt?'Portfólio e criativos':'Portfolio & creative (PT)'};
  if(has(['mecatronica','mechatronics','resistor','resistores','eletricidade','electricity'])) return {href:'/estudos/mecatronica/',label:pt?'Bancada de Mecatrônica':'Mechatronics bench (PT)'};
  if(has(['cripto','crypto','bitcoin','mercado','markets'])) return {href:'/radar-ia-cripto/',label:pt?'Radar IA + Cripto':'AI + Crypto Radar (PT)'};
  return null;
}
export function mountEntry(root){
  if(!root || root.dataset.mounted==='true')return;
  root.dataset.mounted='true';
  const pt=document.documentElement.lang.startsWith('pt'), lang=pt?'pt':'en';
  const t=(en,br)=>pt?br:en;
  const action=root.dataset.aiEntry;
  const catalog=action==='intent' && Boolean(root.closest('.vl-home, .product-home, .hero[data-catalog-hero]'));
  const input=document.createElement('textarea'), button=document.createElement('button'), out=document.createElement('pre'), link=document.createElement('a'), copy=document.createElement('button');
  const label=action==='intent'?(catalog?t('Find a tool','Encontrar ferramenta'):t('Find a technical route','Perguntar / encontrar trilha')):t('Free-text intake','Diagnóstico em texto livre');
  input.setAttribute('aria-label',label);input.placeholder=label;input.rows=catalog?1:2;input.maxLength=2500;
  button.type=copy.type='button';button.textContent=action==='intent'?t('Preview route','Ver trilha'):t('Analyze setup','Analisar setup');
  out.setAttribute('role','status'); link.hidden=copy.hidden=true;copy.textContent=t('Copy Markdown','Copiar Markdown');
  root.append(input,button,out,link,copy);
  let ticket=0, markdown='';
  copy.onclick=async()=>{try{await navigator.clipboard.writeText(markdown);}catch{const range=document.createRange();range.selectNodeContents(out);getSelection()?.removeAllRanges();getSelection()?.addRange(range);}};
  if(action==='intake') input.value=extract(new URLSearchParams(location.search).get('context')||'',root.dataset.vertical).entities.join(' ');
  function clear(){ticket++;out.textContent='';link.hidden=copy.hidden=true;}
  let debounce;
  input.oninput=()=>{
    clear();clearTimeout(debounce);
    if(action==='intake' && input.value.trim().length>=8) debounce=setTimeout(()=>button.click(),700);
  };
  button.onclick=()=>{
    clearTimeout(debounce);clear();if(!input.value.trim()){input.focus();return;}
    const token=ticket, signals=extract(input.value,root.dataset.vertical);
    if(catalog){
      const match=catalogRoute(input.value,lang);
      if(match){out.textContent=match.label;link.href=match.href;link.textContent=t('Open ','Abrir ')+match.label;link.hidden=false;root.dataset.source='catalog';return;}
      if(!signals.entities.some(entity=>Object.values(catalogs).some(terms=>terms.includes(entity)))){
        out.textContent=t('No matching tool. Browse the catalog below.','Nenhuma ferramenta correspondente. Explore o catálogo abaixo.');root.dataset.source='catalog';return;
      }
    }
    ask({action,lang,...signals},(v,source)=>{
      if(token!==ticket)return;
      if(action==='intent'){
        const url=new URL(v.recommended_route,location.origin);url.searchParams.set('context',signals.entities.join(' '));url.hash='intake';
        link.href=url.href;link.textContent=t('Open ','Abrir ')+v.vertical;
        out.textContent=v.vertical+' · '+v.urgency+'\n'+v.quick_reply.replace(/\s+/g,' ');
      }else{
        markdown=['## '+v.detected_setup,t('Risk','Risco')+' '+v.risk_score+'/100',...Object.entries(v.fields).map(([k,x])=>k+' · '+x),...v.priorities.map(x=>'- '+x),'',...v.plan].join('\n');
        out.textContent=markdown;link.href='https://wa.me/5541997857043?text='+encodeURIComponent(v.whatsapp_summary);link.textContent='WhatsApp';copy.hidden=false;
      }
      root.dataset.source=source;link.hidden=false;
    });
  };
}

export async function narrateEvent(p,display){
  if(!valid(p)) throw new Error('Unsupported diagnostic signals');
  display(localResult(p).quick_reply);
}
