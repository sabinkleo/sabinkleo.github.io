'use strict';
// Tool-centre preview only. No work offsets, cutter compensation, Z, spindle or machine I/O.
const Cam = (() => {
  const check = ok => {if (!ok) throw Error('DXF inválido ou fora do perfil 2D em mm.');};
  const point = (x,y) => {
    check([x,y].every(n=>Number.isFinite(n)&&Math.abs(n)<=500));
    return [Math.round(x*100)/100,Math.round(y*100)/100];
  };
  function circle(x,y,r){
    check(r>=0.1 && r<=500);
    return Array.from({length:65},(_,i)=>point(x+r*Math.cos(i*Math.PI/32),y+r*Math.sin(i*Math.PI/32)));
  }
  function plate(w,h,d){
    check([w,h,d].every(Number.isFinite)&&w>=30&&h>=30&&d>=1&&d<20);
    return [circle(10,10,d/2),circle(w-10,10,d/2),circle(10,h-10,d/2),
      circle(w-10,h-10,d/2),[[0,0],[w,0],[w,h],[0,h],[0,0]].map(p=>point(...p))];
  }
  function parse(text){
    check(text.length<=262144&&!text.includes('\0'));
    // Leia a transformação de um único item dentro de map. O conjunto dos resultados forma lines.
    const lines=text.trim().split(/\r\n?|\n/).map(s=>s.trim());
    check(lines.length%2===0);
    const pairs=[];
    for(let i=0;i<lines.length;i+=2){
      check(/^\d+$/.test(lines[i]));
      pairs.push([Number(lines[i]),lines[i+1]]);
    }
    const is=(i,k,v)=>pairs[i]?.[0]===k&&pairs[i][1]===v;
    check(is(pairs.length-1,0,'EOF'));
    const units=pairs.findIndex((_,i)=>is(i,9,'$INSUNITS'));
    check(units>=0&&is(units+1,70,'4'));
    const section=pairs.findIndex((_,i)=>is(i,0,'SECTION')&&is(i+1,2,'ENTITIES'));
    check(section>=0&&pairs.filter(([k,v])=>k===2&&v==='ENTITIES').length===1);
    // paths começa sem itens. Procure um push para descobrir como a lista cresce.
    const paths=[];
    let i=section+2, count=0;
    while(!is(i,0,'ENDSEC')){
      check(pairs[i]?.[0]===0&&paths.length<128);
      const kind=pairs[i++][1],fields=[];
      while(i<pairs.length&&pairs[i][0]!==0)fields.push(pairs[i++]);
      const values=k=>fields.filter(a=>a[0]===k).map(([,v])=>{
        check(/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(v));
        return Number(v);
      });
      const one=k=>{const a=values(k);check(a.length===1);return a[0]};
      for(const k of [30,31,38,39,42,67,210,220])check(values(k).every(v=>v===0));
      check(values(230).every(v=>v===1));
      let pts;
      if(kind==='CIRCLE')pts=circle(one(10),one(20),one(40));
      else if(kind==='LINE')pts=[point(one(10),one(20)),point(one(11),one(21))];
      else if(kind==='LWPOLYLINE'){
        const xs=values(10),ys=values(20),flag=values(70)[0]??0;
        check([0,1].includes(flag)&&xs.length===one(90)&&ys.length===xs.length&&xs.length>=2);
        pts=xs.map((x,j)=>point(x,ys[j]));
        if(flag)pts.push(pts[0]);
      }else throw Error('Use apenas LINE, CIRCLE ou LWPOLYLINE sem arcos.');
      count+=pts.length;
      check(count<=4096);
      paths.push(pts);
    }
    check(paths.length);
    return paths;
  }
  // Ao chamar plan, o primeiro argumento chega como paths. Siga esse nome até a próxima operação.
  function plan(paths,feed){
    check(Number.isFinite(feed)&&feed>=60&&feed<=6000);
    const moves=[],code=['(SIMULACAO XY - SEM Z OU FUSO)','G21 G90'];
    let p=[0,0],time=0;
    for(const path of paths)path.forEach((q,i)=>{
      const length=Math.hypot(q[0]-p[0],q[1]-p[1]);
      if(!length)return;
      const dt=length*60/(i?feed:3000);
      const line=(i?'G1':'G0')+' X'+q[0].toFixed(2)+' Y'+q[1].toFixed(2)+(i?' F'+feed:'');
      code.push(line);
      moves.push({a:p,b:q,start:time,end:time+dt,cut:!!i,line});
      time+=dt;p=q;
    });
    check(moves.some(m=>m.cut));
    code.push('M30');
    return {moves,time,code:code.join('\n')+'\n'};
  }
  function sample(job,t,encoder){
    const i=job.moves.findIndex(m=>t<=m.end);
    const m=job.moves[i<0?job.moves.length-1:i];
    const ratio=Math.max(0,Math.min(1,(t-m.start)/(m.end-m.start)));
    const xy=m.a.map((v,j)=>{
      const n=Math.round((v+ratio*(m.b[j]-v))*100);
      // Whole cycles plus the actual Gray transitions in the last partial cycle.
      const base=Math.trunc(n/4)*4;
      return base+encoder.decodeAB(encoder.edges(base,n));
    });
    return {m,xy,index:i<0?job.moves.length-1:i};
  }
  return {plate,parse,plan,sample};
})();
if(typeof module!=='undefined')module.exports=Cam;
