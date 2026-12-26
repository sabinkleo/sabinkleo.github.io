import {gates,gate,halfAdder,truthTable} from './logic.mjs';
import {solve} from './resistors.mjs';
const $=id=>document.getElementById(id);
const fmt=v=>v.toLocaleString('pt-BR',{maximumFractionDigits:4});
function row(values,active=false){const tr=document.createElement('tr');if(active)tr.className='active';for(const value of values){const td=document.createElement('td');td.textContent=value;tr.append(td);}return tr;}
function calc(){try{const t=$('topology').value;const result=solve(t,$('voltage').valueAsNumber,['r1','r2','r3'].map(id=>$(id).valueAsNumber));$('eq').value=fmt(result.eq)+' Ω';$('total').value=fmt(result.total*1000)+' mA';$('power').value=fmt(result.totalPower*1000)+' mW';$('branches').replaceChildren(...result.currents.map((i,j)=>row(['R'+(j+1),fmt(i*1000),fmt(result.drops[j]),fmt(result.power[j]*1000)])));$('formula').textContent=({series:'Req = R1 + R2 + R3',parallel:'1/Req = 1/R1 + 1/R2 + 1/R3',mixed:'Req = R1 + 1/(1/R2 + 1/R3)',mixed2:'1/Req = 1/(R1 + R2) + 1/R3'})[t];$('res-error').textContent='';}catch(e){for(const id of ['eq','total','power'])$(id).value='—';$('branches').replaceChildren();$('formula').textContent='';$('res-error').textContent=e.message;}}
$('res-form').onsubmit=e=>{e.preventDefault();calc();};
$('res-form').oninput=calc;
// O for…of percorre os valores de gates. Em cada volta, name representa um deles.
for(const name of gates){const option=document.createElement('option');option.value=option.textContent=name;$('gate').append(option);}
function logic(){const type=$('gate').value,a=Number($('a').value),b=Number($('b').value);$('b').disabled=type==='NOT';$('signal-in').textContent=type==='NOT'?'A = '+a:'A = '+a+' · B = '+b;$('signal-gate').textContent=type+' →';$('signal-out').value='Y = '+gate(type,a,b);$('truth').replaceChildren(...truthTable(type).map(p=>row([p.a,p.b??'—',p.y],p.a===a&&(p.b===null||p.b===b))));const h=halfAdder(a,b);$('adder').value='S = '+h.sum+' · C = '+h.carry;}
for(const id of ['gate','a','b'])$(id).onchange=logic;
calc();logic();
