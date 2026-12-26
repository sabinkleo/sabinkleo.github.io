import { whileVisible } from './visibility';

const low=2000, high=7200;
const lanes=[
  {label:'BOOST',unit:'PSI',min:0,max:25,color:'#d3fa43'},
  {label:'AFR',unit:':1',min:10,max:16,color:'#89dad6'},
  {label:'TIMING',unit:'°',min:0,max:32,color:'#c4abfa'},
  {label:'KNOCK',unit:'°',min:0,max:6,color:'#ff9a77'},
];
// Ao chamar sample, o primeiro argumento chega como rpm. Siga esse nome até a próxima operação.
function sample(rpm:number, calibrated:boolean) {
  const spool=1/(1+Math.exp(-(rpm-3240)/340));
  const taper=Math.max(0,(rpm-5200)/2000);
  const knock=Math.exp(-Math.pow((rpm-4880)/235,2))*(calibrated ? 0.8 : 4.4);
  const boost=spool*((calibrated?21:17)-3*taper)+.25*Math.sin(rpm/111);
  const afr=14.6-spool*(calibrated?2.9:2.4)+.11*Math.sin(rpm/143);
  const timing=24-spool*12+taper*6-knock;
  return {channels:[boost,afr,timing,knock],torque:145+boost*9.3-taper*34-knock*3.2};
}
function dyno(root:HTMLElement) {
  const host=root.querySelector<HTMLElement>('[data-dyno-plots]')!;
  const rpmValues=Array.from({length:261},(_,i)=>low+i*20);
  const profiles=[rpmValues.map(r=>sample(r,false)),rpmValues.map(r=>sample(r,true))];
  const charts:any[]=[];
  const slider=root.querySelector('input')!;
  const play=root.querySelector<HTMLButtonElement>('[data-play]')!;
  const output=root.querySelector<HTMLOutputElement>('[data-rpm]')!;
  const event=root.querySelector<HTMLElement>('[data-event]')!;
  const readings=root.querySelectorAll<HTMLOutputElement>('[data-reading]');
  const maps=root.querySelectorAll<HTMLButtonElement>('[data-map]');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let rpm=low, calibrated=false, playing=!motion.matches, visible=false, frame=0, last=0;
  function setCursors() {
    // O for…of percorre os valores de charts. Em cada volta, chart representa um deles.
    for(const chart of charts) chart.setCursor({left:chart.valToPos(rpm,'x'),top:0},false);
  }
  function resizePlots() {
    for(const chart of charts) chart.setSize({width:Math.max(180,Math.floor(host.clientWidth)),height:144});
    setCursors();
  }
  async function mountPlots() {
    const {default:uPlot}=await import('../../../assets/vendor/uplot.mjs');
    lanes.forEach((lane,i)=>{
      const target=document.createElement('div');
      target.className='dyno-plot';
      target.setAttribute('role','img');
      target.setAttribute('aria-label',lane.label+' · '+lane.unit+' · synthetic base and calibrated maps');
      host.append(target);
      const chart=new uPlot({
        width:Math.max(180,Math.floor(host.clientWidth)),height:144,
        scales:{x:{time:false,range:[low,high]},y:{range:[lane.min,lane.max]}},
        axes:[
          {stroke:'#aeb8ad',size:26,grid:{stroke:'#28362d'},values:(_u:any,ticks:number[])=>ticks.map(v=>String(v))},
          {stroke:lane.color,size:52,grid:{stroke:'#28362d'},label:lane.label+' '+lane.unit,labelSize:14}
        ],
        legend:{show:false},
        cursor:{show:true,x:true,y:false,drag:{x:false,y:false,setScale:false},points:{show:false}},
        series:[{}, {label:'Base',stroke:'#aeb8ad',width:1.3,dash:[5,4],points:{show:false}},
          {label:'Calibrated',stroke:lane.color,width:1.8,points:{show:false}}],
      },[rpmValues,...profiles.map(profile=>profile.map(p=>p.channels[i]))],target);
      charts.push(chart);
    });
    host.dataset.ready='true';
    resizePlots();
  }
  let flagged=false;
  function paint() {
    const base=sample(rpm,false), tuned=sample(rpm,true), current=calibrated?tuned:base;
    setCursors();
    const round=Math.round(rpm/10)*10;
    slider.value=String(round); output.value=String(round);
    const delta=(v:number)=>(v>=0?'+':'')+v.toFixed(1);
    const values=[current.torque.toFixed(0),delta(tuned.torque-base.torque),delta(tuned.channels[1]-base.channels[1]),...current.channels.map(v=>v.toFixed(1))];
    readings.forEach((node,i)=>{if(node.value!==values[i]) node.value=values[i];});
    const next=current.channels[3]>.5;
    if(next && !flagged) root.dispatchEvent(new CustomEvent('dyno-warning',{bubbles:true}));
    flagged=next;
    event.textContent=current.channels[3]>.5?'Knock correction · −'+current.channels[3].toFixed(1)+'°':'Knock correction clear';
  }
  function advance(now:number) {
    if(last) rpm+=Math.min(80,now-last)*.46;
    if(rpm>=high){rpm=high;playing=false;}
    last=now; paint();
    if(playing && visible) frame=requestAnimationFrame(advance); else sync();
  }
  function sync() {
    cancelAnimationFrame(frame); last=0;
    play.textContent=playing?'Pause':rpm>=high?'Replay':'Play';
    if(visible && playing) frame=requestAnimationFrame(advance);
  }
  play.onclick=()=>{playing=!playing;if(playing && rpm>=high) rpm=low;sync();};
  slider.oninput=()=>{playing=false;rpm=Number(slider.value);sync();paint();};
  maps.forEach(button=>button.onclick=()=>{
    calibrated=button.dataset.map==='cal';
    maps.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));paint();
  });
  motion.addEventListener('change',()=>{if(motion.matches){playing=false;sync();}});
  const resize=new ResizeObserver(resizePlots); resize.observe(host);
  void mountPlots().catch(()=>{host.dataset.ready='false';host.textContent='Chart unavailable. Use the RPM slider and numeric readings.';});
  paint();
  whileVisible(root,active=>{visible=active;sync();});
}
export default Object.assign(dyno,{nativeDiagnostic:true});
