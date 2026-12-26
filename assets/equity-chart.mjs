import uPlot from './vendor/uplot.mjs';

// UTC epoch milliseconds are preserved. Convert only labels, not the data or axis.
export function equityChart(host,readout,{keys,labels,colors,formatTime,formatValue,describe}) {
  let chart=null,points=[],selected=0;
  const width=()=>Math.max(180,Math.floor(host.clientWidth));
  const height=()=>host.clientWidth<500?235:310;
  function inspect(i) {
    if(!points.length)return;
    selected=Math.max(0,Math.min(points.length-1,i));
    const point=points[selected];
    readout.textContent=describe ? describe(point) : formatTime(point.t)+' · '+keys.map((key,j)=>labels[j]+' '+formatValue(point[key])).join(' · ');
  }
  function cursor() {
    if(chart&&points.length)chart.setCursor({left:chart.valToPos(points[selected].t,'x'),top:0},false);
  }
  // Este trecho registra uma função. Ela será chamada quando ocorrer o evento keydown.
  host.addEventListener('keydown',event=>{
    if(!points.length||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    event.preventDefault();
    inspect(event.key==='Home'?0:event.key==='End'?points.length-1:selected+(event.key==='ArrowLeft'?-1:1));
    readout.setAttribute('aria-live','polite');
    cursor();
  });
  new ResizeObserver(()=>{if(chart&&host.clientWidth>0){chart.setSize({width:width(),height:height()});cursor();}}).observe(host);
  return function update(rows) {
    if(!Array.isArray(rows)||!rows.length||rows.some((p,i)=>!Number.isFinite(p.t)||keys.some(k=>!Number.isFinite(p[k]))||(i>0&&p.t<=rows[i-1].t)))throw Error('Série temporal inválida.');
    points=rows;
    if(chart)chart.destroy();
    host.replaceChildren();
    const span=rows.at(-1).t-rows[0].t;
    chart=new uPlot({
      width:width(),height:height(),
      scales:{x:{time:false,range:span?[rows[0].t,rows.at(-1).t]:[rows[0].t-1800000,rows[0].t+1800000]}},
      axes:[
        {stroke:'#aeb8ad',size:30,grid:{stroke:'#28362d'},values:(_u,ticks)=>ticks.map(t=>formatTime(t,span<86400000?'hora':'dia'))},
        {stroke:'#aeb8ad',size:62,grid:{stroke:'#28362d'},values:(_u,ticks)=>ticks.map(v=>Number(v).toLocaleString('pt-BR',{maximumFractionDigits:1}))}
      ],
      legend:{show:false},
      cursor:{show:true,x:true,y:false,drag:{x:false,y:false,setScale:false},points:{show:true}},
      series:[{},...keys.map((key,i)=>({label:labels[i],stroke:colors[i],width:1.8,...(i===1?{dash:[5,4]}:{}),points:{show:false}}))],
      hooks:{setCursor:[u=>{if(u.cursor.idx!=null)inspect(u.cursor.idx);}]}
    },[rows.map(p=>p.t),...keys.map(k=>rows.map(p=>p[k]))],host);
    inspect(rows.length-1);cursor();
    host.dataset.chartReady='true';
  };
}
