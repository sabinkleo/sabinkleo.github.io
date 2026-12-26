'use strict';
const CACHE='embercrown-v1',ROOT=new URL('./',self.location.href).href;
// Este trecho registra uma função. Ela será chamada quando ocorrer o evento install.
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.add(new URL('index.html',ROOT))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('embercrown-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const url=new URL(e.request.url);if(e.request.method!=='GET'|| ![ROOT,ROOT+'index.html'].includes(url.origin+url.pathname))return;e.respondWith(fetch(e.request).then(async r=>{if(r.ok)await (await caches.open(CACHE)).put(ROOT+'index.html',r.clone());return r}).catch(()=>caches.match(ROOT+'index.html')))});
