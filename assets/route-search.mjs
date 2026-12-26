import uFuzzy from './vendor/ufuzzy.mjs';

const fold = text => String(text).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const matcher = new uFuzzy({intraMode:1});
const routeText = ([name,target]) => fold(name + ' ' + (typeof target === 'string' ? target : ''));
export function searchRoutes(commands, pages, query, lang='en') {
  const needle=fold(query).trim().slice(0,100);
  // O ! inverte o teste de needle. Se o valor for falso, vazio ou ausente, o return encerra a função.
  if (!needle) return commands.slice();
  const terms=needle.split(/\s+/);
  const entries=[...commands,...pages];
  const texts=entries.map(routeText);
  const exact=entries.filter((entry,i)=>terms.every(word=>texts[i].includes(word)));
  const ordered=exact.sort((a,b)=>{
    const score = entry => (fold(entry[0])===needle?8:fold(entry[0]).startsWith(needle)?4:0)+(entry[2]===lang?2:0);
    return score(b)-score(a);
  });
  if (ordered.length || terms.length>5 || !terms.every(word=>/^[a-z0-9]{4,24}$/.test(word))) return ordered.slice(0,30);
  // Fuzzy fallback is navigation only. Never guess an executable command.
  const routes=entries.filter(entry=>typeof entry[1]==='string');
  const haystack=routes.map(routeText);
  const [idxs, info, order]=matcher.search(haystack,needle,1,1000);
  const ranked=info && order ? order.map(i=>info.idx[i]) : (idxs ?? []);
  return ranked.slice(0,12).map(i=>routes[i]);
}
