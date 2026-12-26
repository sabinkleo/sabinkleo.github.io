'use strict'
const $=id=>document.getElementById(id),mode=$('mode'),src=$('src'),preset=$('preset')
let pt=false,report,original=''
const t=(a,b)=>pt?b:a
const examples=[
['Sci-Fi','The antenna turned north.\n\nA pulse struck the glass. Why now?\n\n“I remember that sound.”\n\nShe ran. The alarm rang twice!\n\nOne second left. Who sent the warning?','A antena girou para o norte.\n\nUm pulso atingiu o vidro. Por que agora?\n\n“Eu lembro desse som.”\n\nEla correu. O alarme tocou duas vezes!\n\nFalta um segundo. Quem enviou o aviso?',0],
['Dark Romance','My rival took the last seat.\n\n“Afraid of losing?”\n\nHis gaze lingered. I wanted to leave.\n\nThe key was warm in my palm.\n\n“Do you trust me?” The door locked!','Meu rival pegou o último lugar.\n\n“Medo de perder?”\n\nO olhar dele demorou. Queria sair.\n\nA chave estava quente na minha mão.\n\n“Confia em mim?” A porta travou!',1],
['Thriller','The house was empty.\n\nI thought of the missing key.\n\n“Who is there?”\n\nFootsteps stopped.\n\nThe alarm rang! Why was it inside?','A casa estava vazia.\n\nPensei na chave perdida.\n\n“Quem está aí?”\n\nOs passos pararam.\n\nO alarme tocou! Por que estava dentro?',0],
['YouTube','Why did the ferry vanish?\n\nWe followed the river.\n\nThe data showed two trips.\n\nBut look at the timestamp!\n\nWhich crossing was real?','Por que a balsa sumiu?\n\nSeguimos o rio.\n\nOs dados mostram duas viagens.\n\nMas veja o horário!\n\nQual travessia foi real?',2],
['VSL','Lost another lead?\n\nOur method sorts each reply.\n\nThe test logged 20 calls.\n\nBut what about weekends?\n\nTry one shift.','Perdeu outro cliente?\n\nNosso método organiza as respostas.\n\nO teste registrou 20 ligações.\n\nMas e no fim de semana?\n\nTeste por um turno.',3]]
const specs=[
['Action|Dialogue|Exposition|Reflection','Ação|Diálogo|Exposição|Reflexão',/ran|struck|turned|rang|jump|correu|girou|tocou|atingiu/i,/[“"”—]|said|disse/i,/thought|remember|felt|pensei|lembro|sentiu/i],
['Attraction|Banter|Conflict|Sensory payoff','Atração|Provocação|Conflito|Sensações',/gaze|want|desire|olhar|queria|desejo/i,/[“"”—]|said|disse/i,/warm|touch|kiss|quente|toque|beijo/i],
['Curiosity|Story|Explanation|Interrupt','Curiosidade|História|Explicação|Interrupção',/\?|why|por que/i,/follow|went|seguim|fomos/i,/look|try|watch|veja|tente/i],
['Pain|Mechanism|Proof|Offer','Dor|Mecanismo|Prova|Oferta',/lost|pain|perdeu|dor|problem/i,/method|system|método|sistema/i,/try|buy|price|preço|compre|teste por|\?/i]]
function score(text){
 const idx=mode.selectedIndex%4, spec=specs[idx],labels=spec[+pt].split('|')
 // O filtro mantém em para os itens que passam pelo teste. O que acontece se nenhum passar?
 const para=text.trim().split(/\n\s*\n/).filter(s=>/[\p{L}\d]/u.test(s))
 const count=s=>(s.match(/[\p{L}\d]+(?:[-’'][\p{L}\d]+)*/gu)||[]).length
 const total=count(text),target=total<180?1:[475,425,275,250][idx],groups=[]
 if(!total)throw Error(t('Enter text first.','Insira o texto.'))
 for(let p of para){
  const n=count(p),last=groups.at(-1)
  if(!last||last.words>=target||last.words+n>target*1.25)groups.push({words:0,hits:0,bins:[0,0,0,0]})
  const u=groups.at(-1)
  u.words+=n
  u.hits+=(p.match(/[?!]|\b(but|risk|alarm|lost|locked|last|now|mas|risco|alarme|perdeu|travou|último|agora)\b/gi)||[]).length
  const k=spec[3].test(p)?1:spec[2].test(p)?0:spec[4].test(p)?3:2
  u.bins[k]+=n
 }
 const sums=labels.map((_,i)=>groups.reduce((v,u)=>v+u.bins[i],0))
 let prev=0,acc=0
 const mix=sums.map(v=>{acc+=v;let x=Math.round(acc*100/total);let n=x-prev;prev=x;return n})
 const curve=groups.map(u=>Math.min(10,2+Math.round(u.hits*2/Math.max(1,u.words/55))))
 const units=groups.map((u,i)=>({...u,tension:curve[i],focus:labels[u.bins.indexOf(Math.max(...u.bins))],directive:curve[i]>=6?t('Resolve one question before adding a cost.','Responda uma pergunta antes de aumentar o custo.'):t('Give [Subject] a deadline and show the consequence.','Dê um prazo a [Sujeito] e mostre a consequência.')}))
 return {mode:mode.value,lang:pt?'pt':'en',method:'browser-keywords-v1',words:total,labels,mix,curve,units,mean:curve.reduce((v,n,i)=>v+n*groups[i].words,0)/total}
}
function chart(){
 const a=report.curve.slice(),i=+$('unit').value
 a[i]=+$('slider').value
 $('level').textContent=a[i]+'/10'
 const x=j=>a.length===1?300:32+536*j/(a.length-1),y=v=>202-17*v
 const points=b=>b.map((v,j)=>x(j)+','+y(v)).join(' ')
 $('chart').innerHTML='<svg viewBox="0 0 600 232" role="img" aria-label="'+a.join(', ')+'">'+[2,4,6,8,10].map(n=>'<path d="M30 '+y(n)+'H580" stroke="#d6c9e5"/><text x="6" y="'+(y(n)+5)+'">'+n+'</text>').join('')+
 '<polyline stroke="#8c78a0" fill="none" stroke-dasharray="6 6" points="'+points(report.curve)+'"/><polyline fill="none" stroke="#622eb0" stroke-width="4" points="'+points(a)+'"/>'+
 a.map((v,j)=>'<circle cx="'+x(j)+'" cy="'+y(v)+'" r="'+(i===j?8:4)+'" fill="#622eb0"><title>'+(j+1)+' · '+v+'</title></circle>'+(j%Math.ceil(a.length/10)?'':'<text x="'+x(j)+'" y="220" text-anchor="middle">'+(j+1)+'</text>')).join('')+'</svg>'
}
function render(){
 try{
 const batch=mode.value==='triage'
 const docs=batch?src.value.split(/^---\s*$/m):[src.value]
 if(batch&&docs.length<2)throw Error(t('Separate openings with --- on its own line.','Separe as aberturas com --- em uma linha.'))
 const results=docs.map((d,i)=>({...score(d),id:i+1})).sort((a,b)=>b.mean-a.mean)
 report=results[0]
 report.ranking=batch?results.map(({id,mean})=>({id,mean})):[]
 $('rank').textContent=batch?t('Highest first · ','Maior primeiro · ')+results.map(r=>'#'+r.id+' ('+r.mean.toFixed(1)+')').join(' / '):''
 $('stats').textContent=report.words+t(' words',' palavras')+' · μ '+report.mean.toFixed(1)
 $('mix').innerHTML=report.labels.map((l,i)=>'<div class="row"><span>'+l+' · '+report.mix[i]+'%</span><meter max="100" value="'+report.mix[i]+'"></meter></div>').join('')
 $('units').innerHTML=report.units.map((u,i)=>'<details><summary>#'+(i+1)+' · '+u.focus+' · '+u.tension+'/10</summary>'+u.words+t(' words',' palavras')+' · '+u.hits+t(' signals',' sinais')+'<p>'+u.directive+'</p></details>').join('')
 $('unit').replaceChildren(...report.curve.map((v,i)=>new Option('#'+(i+1),i)))
 $('unit').value=report.curve.indexOf(Math.max(...report.curve));$('unit').onchange()
 $('advice').textContent=(mode.selectedIndex===1&&report.mix[3]>35?t('Review the balance of sensory beats. ','Revise o peso das sensações. '):'')+report.units[+$('unit').value].directive
 $('status').textContent=t('Analyzed locally. ','Análise local. ')+(report.words<180?t('Short text uses one paragraph per point.','Textos curtos usam um parágrafo por ponto.'):'')
 document.querySelectorAll('.actions button').forEach(b=>b.disabled=false)
 }catch(e){dirty();$('status').textContent=e.message}
}
function dirty(){
 document.querySelectorAll('.actions button').forEach(b=>b.disabled=true)
 $('status').textContent=t('Run again to update results.','Analise novamente para atualizar.')
 $('hint').textContent=t('Local TXT / MD. Separate openings with a line containing ---','TXT / MD local. Separe aberturas com uma linha contendo ---')
}
$('unit').onchange=()=>{$('slider').value=report.curve[+$('unit').value];chart()}
$('slider').oninput=chart
$('run').onclick=render
src.oninput=dirty;mode.onchange=dirty
function sample(){
 const ex=examples[preset.selectedIndex]
 if(!ex)return
 mode.selectedIndex=ex[3];original=src.value=ex[1+Number(pt)];render()
}
preset.onchange=sample
$('lang').onclick=()=>{
 pt=!pt;document.documentElement.lang=pt?'pt-BR':'en';$('lang').textContent=pt?'EN':'PT-BR'
 document.querySelectorAll('[data-pt]').forEach(el=>{el.dataset.en??=el.textContent;el.textContent=pt?el.dataset.pt:el.dataset.en})
 dirty();if(src.value===original)sample();else render()
}
$('files').onchange=async e=>{
 const files=[...e.target.files];if(!files.length)return
 if(files.some(f=>!/[.](txt|md)$/i.test(f))||files.reduce((s,f)=>s+f.size,0)>2000000){$('status').textContent='TXT / MD · max 2 MB';return}
 src.value=(await Promise.all(files.map(f=>f.text()))).join('\n---\n')
 if(files.length>1)mode.value='triage'
 render()
}
// Ao chamar save, o primeiro argumento chega como name. Siga esse nome até a próxima operação.
function save(name,blob){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='xray-'+name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
const outline=()=>report.units.map((u,i)=>(i+1)+'. '+u.focus+' ('+u.tension+'/10) — '+u.directive).join('\n')
$('json').onclick=()=>save('report.json',new Blob([JSON.stringify(report,null,2)]))
$('md').onclick=()=>save('report.md',new Blob(['# Narrative X-Ray · '+report.mode+'\n\n'+$('stats').textContent+'\n\n'+report.labels.map((l,i)=>l+' '+report.mix[i]+'%').join(' / ')+'\n\n'+outline()]))
$('outline').onclick=()=>save('outline.md',new Blob([outline()]))
$('kit').onclick=()=>{
 const c=document.createElement('canvas');c.width=1080;c.height=1920
 const g=c.getContext('2d'),color=report.mode==='romance_spice'?'#f43f5e':'#06b6d4'
 g.fillStyle='#0a0a0f';g.fillRect(0,0,1080,1920)
 function line(s,y,size=52,col='white'){g.fillStyle=col;g.font=size+'px sans-serif';g.fillText(s,80,y,920)}
 line('VÉRTICE LABS     /     '+report.mode.toUpperCase(),174,36,color);line('Narrative X-Ray',360,110)
 line($('stats').textContent,490)
 g.strokeStyle=color;g.lineWidth=9;g.beginPath();g.moveTo(78,1050-report.curve[0]*46);report.curve.forEach((v,i)=>g.lineTo(report.curve.length===1?996:80+i*916/(report.curve.length-1),1050-v*46));g.stroke()
 report.labels.forEach((l,i)=>line(l+'   '+report.mix[i]+'%',1180+i*104))
 line(t('Estimated pacing','Ritmo estimado'),1680,44,color);line('verticelabs.me/narrative-xray',1780,44)
 c.toBlob(b=>save('story.png',b))
}
preset.replaceChildren(...examples.map(e=>new Option(e[0])))
dirty();sample()
