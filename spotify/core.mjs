const apiBase = 'https://api.spotify.com/v1';
export const scopes = ['user-top-read','user-library-read','user-read-recently-played'];
export const base64url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/g,'');
export const clientValid = id => /^[0-9a-f]{32}$/i.test(id);
export const randomValue = () => base64url(crypto.getRandomValues(new Uint8Array(32)));
export const challenge = async verifier => base64url(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)));
export async function authURL(client,redirect,state,verifier) {
 if (!clientValid(client)) throw Error('Client ID inválido.');
 const url = new URL('https://accounts.spotify.com/authorize');
 url.search = new URLSearchParams({client_id:client,response_type:'code',redirect_uri:redirect,scope:scopes.join(' '),state,code_challenge_method:'S256',code_challenge:await challenge(verifier)});
 return url.href;
}
export function callbackValid(saved,state,now=Date.now()) {
 return Boolean(saved?.state && state===saved.state && clientValid(saved.client) && /^[A-Za-z0-9_-]{43}$/.test(saved.verifier) && Number.isFinite(saved.created) && now>=saved.created && now-saved.created<600000);
}
export async function tokenRequest(saved,code,fetcher=fetch) {
 const res = await fetcher('https://accounts.spotify.com/api/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'authorization_code',code,redirect_uri:saved.redirect,client_id:saved.client,code_verifier:saved.verifier}),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
 if (!res.ok) throw Error('Spotify não autorizou a sessão. Reconecte e confira o Client ID e a URL de retorno.');
 const data=await res.json();
 if(typeof data.access_token!=='string'||!data.access_token) throw Error('Resposta de autorização inválida.');
 return data.access_token;
}
export async function getData(path,token,fetcher=fetch) {
 if(!/^\/me\/(top\/(tracks|artists)|tracks|player\/recently-played)(\?|$)/.test(path)) throw Error('Endpoint inválido.');
 const res=await fetcher(apiBase+path,{headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
 if(res.status===401) throw Error('Sessão expirada. Desconecte e conecte novamente.');
 if(res.status===403) throw Error('Acesso negado pelo Spotify. Confira as permissões, modo de desenvolvimento e usuários autorizados.');
 if(res.status===429) throw Error('Limite do Spotify atingido. Aguarde '+(res.headers.get('Retry-After')||'alguns')+' segundos antes de tentar novamente.');
 if(!res.ok) throw Error('Spotify indisponível neste momento ('+res.status+').');
 return res.json();
}
export function safeLink(item,type) {
 const id=item?.id;
 return /^[A-Za-z0-9]{22}$/.test(id||'') && ['track','artist'].includes(type) ? 'https://open.spotify.com/'+type+'/'+id : null;
}
export function normalize(item,type='track') {
 if(!item||typeof item.name!=='string') return null;
 return {name:item.name,subtitle:type==='artist'?'':(item.artists||[]).map(x=>x.name).filter(Boolean).join(', '),link:safeLink(item,type)};
}
