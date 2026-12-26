// CSV padrão (RFC4180: aspas para vírgulas, quebras e aspas internas).
const cell=value=>{let s=value==null?'':String(value);return /[",\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
export function csvString(rows,columns){
 if(!Array.isArray(rows))throw new TypeError('rows deve ser array');
 const arrays=rows.length>0&&Array.isArray(rows[0]);
 const keys=columns??(arrays?null:Object.keys(rows[0]??{}));
 const lines=[];if(keys?.length)lines.push(keys.map(cell).join(','));
 // O for…of percorre os valores de rows. Em cada volta, row representa um deles.
 for(const row of rows){const vals=arrays?row:(keys??[]).map(k=>row[k]);lines.push(vals.map(cell).join(','))}
 return lines.join('\r\n')+'\r\n';
}
export function exportCSV(filename,rows,columns){
 const txt=csvString(rows,columns);
 if(typeof document!=='undefined'&&typeof Blob!=='undefined'){
   const url=URL.createObjectURL(new Blob(['\uFEFF',txt],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=filename.endsWith('.csv')?filename:filename+'.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return txt;
}
export function clamp(value,min,max){return Math.min(max,Math.max(min,value))}
