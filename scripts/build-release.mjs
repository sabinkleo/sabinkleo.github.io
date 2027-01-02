import { describe, enrich, discovery } from './public-discovery.mjs';
import { allowedEditorialQuery } from './editorial-source-query.mjs';
// Explicit public release: public homepage, services, Academy, local diagnostic, reviewed editorial archive; no full Astro dist.
import { mkdir, copyFile, readFile, writeFile } from 'node:fs/promises';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const dest = resolve(process.argv[2] || '_site');
const copy = async (source, target=source) => {
  await mkdir(dirname(join(dest,target)),{recursive:true});
  await copyFile(join(root,source),join(dest,target));
};
const put = async (target, text) => {
  await mkdir(dirname(join(dest,target)),{recursive:true});
  await writeFile(join(dest,target),text);
};
const checked = (html, pattern, value) => {
  if (typeof pattern==='string' ? !html.includes(pattern) : !pattern.test(html)) throw Error('Unexpected source markup: '+String(pattern));
  return html.replace(pattern,value);
};
// Public release deliberately omits trackers, consent UI, closed global navigation.
function publicPage(html, nav, styles) {
  html=checked(html, /<link rel="stylesheet" href="\/assets\/consent\.css">\s*/, '');
  html=checked(html, /<script defer src="\/assets\/measurement\.js"><\/script>\s*/, '');
  html=checked(html, /<link rel="stylesheet" href="\/assets\/vl-nav\.css">\s*/, '');
  html=checked(html, /<nav class="vl-nav vl-unified-nav"[\s\S]*?<\/nav>/, nav);
  html=checked(html, '</style>', styles+'</style>');
  return html;
}
const landingNav='<header><nav class="wrap nav" aria-label="Navegação da vitrine"><a class="logo" href="/">Vértice Labs</a><div class="nav-links"><a href="#servicos">Serviços</a><a href="#projetos">Projetos</a><a href="#como">Como funciona</a><a href="/academy/">Academy</a><a href="/observatorio/">Observatório</a></div><a class="button" href="#diagnostico">Contato</a></nav></header>';
const landingStyles='#servicos article:target{outline:2px solid var(--ink);outline-offset:3px;scroll-margin-block:24px}.nav-links{flex-wrap:wrap}.nav-links a{color:var(--ink)}.nav{gap:12px}.nav .button{flex-shrink:0}.nav .logo{font-size:19px}@media(max-width:720px){.nav{min-height:69px}}';
let landing=publicPage(await readFile(join(root,'solucoes/index.html'),'utf8'),landingNav,landingStyles);
landing=checked(landing,'<a href="/n1/">Explorar também o protótipo de inventário N1 →</a>','<span class="scope">Demonstração completa em manutenção</span>');
landing=checked(landing,'<a href="/klein/" style="color:var(--teal);font-weight:750">Conheça Leo Klein e o portfólio →</a>','<span class="scope" id="laboratorio-status">Outras ferramentas do laboratório e o portfólio completo: temporariamente em manutenção.</span>');
landing=checked(landing,'<a href="/pt/">Laboratório</a><a href="/klein/">Portfólio</a>','<a href="/academy/">Academy</a><a href="/observatorio/">Observatório</a><a href="#laboratorio-status">Estado do laboratório</a>');
landing=checked(landing,'<a href="/raio-x-vendas/">Rota da ferramenta no laboratório →</a>','<a href="/raio-x-vendas/">Abrir simulador gratuito →</a>');
landing=checked(landing,'O laboratório público pode ficar em manutenção.','Outros módulos do laboratório seguem em manutenção.');
landing=checked(landing,'Sem compromisso de contratação. Começamos com informações agregadas, não com dados de clientes.</p>', 'Sem compromisso de contratação. Começamos com informações agregadas, não com dados de clientes.</p><p class="hero-note"><a href="/observatorio/">Ler o Observatório de negócios →</a></p>');
const simulatorNav='<header><nav class="wrap" aria-label="Voltar à vitrine"><a class="brand" href="/solucoes/">Vértice <span>Labs</span></a><a href="/solucoes/">Voltar aos serviços</a></nav></header>';
const simulatorStyles=':root{--panel:var(--vl-color-surface);--line:var(--vl-color-line);--ink:var(--vl-color-text);--muted:var(--vl-color-muted);--warn:var(--vl-color-warning)}body{background-image:none!important}.vl-sales-diagnostic{background:var(--vl-color-ground);color:var(--ink)}header{background:var(--vl-color-surface)}nav{height:auto;min-height:70px;gap:12px}.field input,.field select,.metric{background:var(--vl-color-ground);color:var(--ink);border-color:var(--line)}.field input:focus,.field select:focus{box-shadow:none}button,.cta{background:var(--vl-color-accent);color:var(--vl-color-on-accent)}button.secondary{border-color:var(--line);color:var(--ink)}.warning{background:var(--vl-color-raised);color:var(--ink)}.step{border-color:var(--line)}.panel,.metric{min-width:0}.vl-public-skip{position:absolute;top:-100px;left:12px;padding:10px;background:var(--vl-color-ground);z-index:100}.vl-public-skip:focus{top:12px}@media(max-width:520px){.wrap{padding-inline:17px}.panel{padding:16px}.field input,.field select{font-size:16px}}';
let simulator=publicPage(await readFile(join(root,'raio-x-vendas/index.html'),'utf8'),simulatorNav,simulatorStyles);
simulator=checked(simulator,'<link rel="stylesheet" href="/assets/site-shell.css">','<link rel="stylesheet" href="/assets/vl-tokens.css"><link rel="stylesheet" href="/assets/fonts.css">');
simulator=checked(simulator,'<meta name="theme-color" content="#090a09">','<meta name="theme-color" content="#FFFFFF">');
simulator=checked(simulator,'Métricas opcionais apenas com consentimento. <a href="/politica-de-privacidade/">Privacidade</a>. <a href="/">Ver outros módulos</a>.','O cálculo fica neste navegador. Não carregamos rastreadores neste release. Ao abrir o WhatsApp, você escolhe se envia o resumo. <a href="/solucoes/">Voltar aos serviços</a>.');
function verifyPage(html, files, anchors, canonicalRoot=false) {
  if (/measurement\.js|googletagmanager|data-hud-trigger|https?:\/\/(?!verticelabs\.me\/|wa\.me\/)/i.test(html)) throw Error('Unexpected external or tracking dependency');
  for(const [,url] of html.matchAll(/(?:href|src)="([^"]+)"/g)){
    if(url.startsWith('#')){
      if(!html.includes('id="'+url.slice(1)+'"')) throw Error('Broken anchor: '+url);
    }else if(url.startsWith('/')){
      const path=new URL(url,'https://verticelabs.me').pathname;
      if(!files.has(path)&&!anchors.has(path)) throw Error('Unpublished destination: '+url);
    }else if(!(canonicalRoot && url==='https://verticelabs.me/')&&!/^https:\/\/(?:wa\.me\/5541997857043(?:\?|$)|verticelabs\.me\/(?:solucoes|raio-x-vendas)\/$)/.test(url)){
      throw Error('Unexpected URL: '+url);
    }
  }
}
const assets = [
  'assets/vitrine.css', 'assets/retornos.js',
  'assets/vl-tokens.css','assets/fonts.css','assets/site-shell.css',
  'assets/fonts/instrument-serif-latin-400-normal.woff2',
  'assets/fonts/space-grotesk-latin-wght-normal.woff2',
  'assets/fonts/ibm-plex-mono-latin-400-normal.woff2',
  'assets/fonts/ibm-plex-mono-latin-500-normal.woff2',
  'assets/fonts/OFL-Instrument-Serif.txt','assets/fonts/OFL-Space-Grotesk.txt','assets/fonts/OFL-IBM-Plex-Mono.txt',
  'assets/revenue-campaign.js','assets/revenue-pilot.js',
  'solucoes/media/raio-x.webp','solucoes/media/mini-utm.webp',
  'solucoes/media/sites-illustration.webp','solucoes/media/marketing-illustration.webp','solucoes/media/automation-illustration.webp'
];
const academySlugs=['anuncio-e-pagina','caminhos-de-contato','teste-de-criativos','contatos-e-vendas','descoberta-local-e-ia','escolher-o-canal'];
const academyPages=['academy/index.html','academy/ferramentas/index.html',...academySlugs.map(slug=>'academy/guia/'+slug+'/index.html')];
const academyAssets=['academy/assets/public.css','academy/assets/tools.mjs','academy/assets/learning-illustration.webp'];
const routes=new Set(['/','/solucoes/','/raio-x-vendas/','/observatorio/',...academyPages.map(path=>'/'+path.replace(/index\.html$/,''))]);
const home=await readFile(join(root,'releases/home/index.html'),'utf8');
const files=new Set([...assets,...academyAssets].map(x=>'/'+x));
files.add('/observatorio/feed.xml');
files.add('/dados-publicos.json');
verifyPage(home,files,routes,true);
for (const [,fragment] of home.matchAll(/href="\/solucoes\/#([^"]+)"/g)) {
  if (!landing.includes('id="'+fragment+'"')) throw Error('Missing service target: '+fragment);
}
verifyPage(landing,files,routes);
verifyPage(simulator,files,routes);
const template=await readFile(join(root,'releases/maintenance/template.html'),'utf8');
const values={title:'Página não encontrada',eyebrow:'ERRO 404',description:'Este endereço não está publicado. As demais ferramentas do laboratório continuam em manutenção.',action:'<a class="cta" href="/">Voltar à vitrine →</a>'};
const missing=template.replace(/{{(title|eyebrow|description|action)}}/g,(_,key)=>values[key]);
// Output must be new: an obsolete artifact can expose old content.
await mkdir(dest,{recursive:false});
await put('index.html',enrich('/',home));
const academySources=new Set(['support.google.com','business-auth.facebook.com','about.ads.microsoft.com','adstransparency.google.com','www.facebook.com','whatsappbusiness.com','developers.google.com','www.w3.org','secure.facebook.com','business.facebook.com','developers.facebook.com','training.marketing.linkedin.com','blog.google','advertising.amazon.com','business.linkedin.com','ads.tiktok.com']);
for (const file of academyPages) {
  const source=await readFile(join(root,file),'utf8');
  if (!source.includes('<meta name="referrer" content="no-referrer">') || /measurement\.js|googletagmanager|data-hud-trigger|<iframe|<form[^>]*(?:action|method)=/i.test(source)) throw Error('Unexpected academy dependency: '+file);
  for (const [,attr,url] of source.matchAll(/(href|src)="([^"]+)"/g)) {
    if(url.startsWith('#')) {
      if(!source.includes('id="'+url.slice(1)+'"'))throw Error('Broken academy anchor: '+url);
      continue;
    }
    const target=new URL(url,'https://verticelabs.me/'+file);
    if (target.origin==='https://verticelabs.me') {
      if (!routes.has(target.pathname)&&!files.has(target.pathname))throw Error('Unpublished academy link: '+url);
    } else {
      if(target.protocol!=='https:'||attr==='src'||!academySources.has(target.hostname)||target.username||target.password||[...target.searchParams.keys()].some(key=>/token|key|secret|auth|email/i.test(key)))throw Error('Unexpected academy reference: '+url);
    }
  }
  await put(file,enrich('/'+file.replace(/index\.html$/,''),source));
}
for (const file of academyAssets) await copy(file);
await put('solucoes/index.html',enrich('/solucoes/',landing));
await put('raio-x-vendas/index.html',enrich('/raio-x-vendas/',simulator));
await put('404.html',missing);
// Publish only reviewed static editorial pages and their tightly scoped assets.
// The repository's editorial queue, manifest, media packages and other routes stay excluded.
const articles = ['agentic-commerce-walmart-meta','frete-search-console','github-cli-eventos-pr','google-workspace-mcp-cli','shirudo-protecao-linux','observatorio-dezembro-2026','calendario-marketing-2027-q1'];
const editorialAssets = ['index.html','feed.xml','sitemap.xml','assets/site.css','assets/site.js','assets/compartilhar.png',...articles.map(slug=>slug+'/index.html')];
const editorialSources = new Set(['about.fb.com','corporate.walmart.com','developers.google.com','github.blog','openai.com','workspace.google.com','business.google.com','changelog.shopify.com','blog.n8n.io','developers.facebook.com','business.facebook.com','support.google.com','blog.google']);
for (const file of editorialAssets) {
  if (file.endsWith('.html')) {
    const source = await readFile(join(root,'observatorio',file),'utf8');
    if (!source.includes('<!-- generated by editorial/sitegen.py -->') || /measurement\.js|googletagmanager|data-hud-trigger|href="\/(?:positivo|Linux|linux|crm|n1|pt|en)\//i.test(source)) throw Error('Unexpected editorial publication dependency: '+file);
    for (const [,attr,url] of source.matchAll(/(href|src)="([^"]+)"/g)) {
      const target = new URL(url,'https://verticelabs.me/observatorio/'+file);
      if (target.origin === 'https://verticelabs.me') {
        if (!(routes.has(target.pathname)||files.has(target.pathname)||target.pathname==='/observatorio'||editorialAssets.some(path=>target.pathname==='/observatorio/'+path)||articles.some(slug=>target.pathname==='/observatorio/'+slug+'/'))) throw Error('Unpublished editorial link: '+url);
      } else {
        if (target.protocol!=='https:' || !editorialSources.has(target.hostname) || target.username || target.password || !allowedEditorialQuery(target)) throw Error('Unexpected editorial source: '+url);
        if (attr==='src') throw Error('Remote editorial asset: '+url);
      }
    }
    await put('observatorio/'+file,source.replace('<meta charset="utf-8">','<meta charset="utf-8">\n<meta name="referrer" content="no-referrer">'));
  } else await copy('observatorio/'+file);
}
await copy('CNAME');
const publicRoutes=[...routes,...articles.map(slug=>'/observatorio/'+slug+'/')];
const pages=await Promise.all(publicRoutes.map(async path=>
  describe(path,await readFile(join(dest,path.slice(1),'index.html'),'utf8'))));
const {sitemap,json,markdown}=discovery(pages);
await put('sitemap.xml',sitemap);
await put('dados-publicos.json',json);
await put('llms.txt',markdown);
await copy('releases/home/robots.txt','robots.txt');
// Existing access shortcuts are copied exactly and never advertised in storefront.
for (const [route,source] of [['Linux','Linux/index.html'],['linux','Linux/index.html'],['positivo','public/positivo/index.html']]) await copy(source,route+'/index.html');
for (const asset of assets) await copy(asset);

// Private-by-design personal dashboard; accessible by direct URL only. No personal data is packaged.
for (const file of ["spotify/index.html","spotify/core.mjs","spotify/app.mjs"]) await copy(file);
