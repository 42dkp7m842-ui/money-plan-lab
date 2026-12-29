const CACHE='moneyplanlab-v32-office';
const files=['./office.js','./balance-book.js','return-nav.js','./career-bridge.js?v=2','./cfo-engine.js','./cfo-ui.js','./financial-viz.js','./cfo.css?v=4.0.0','./cfo.css','./forecast.js','./purchase-check.html','./purchase-check.js','./','./index.html','./manifest.webmanifest','./money-plan-icon-180.png','./money-plan-icon-192.png','./money-plan-icon-512.png','./ai-import.js','./analysis.js','./position.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(files.map(path=>new Request(path,{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('moneyplanlab-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const url=new URL(e.request.url);if(e.request.method!=='GET'||url.origin!==self.location.origin||!url.pathname.startsWith(new URL(self.registration.scope).pathname))return;
 e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy)).catch(()=>{})}return r}).catch(async()=>{const cache=await caches.open(CACHE);return await cache.match(e.request)|| (e.request.mode==='navigate'?await cache.match('./index.html'):null)||Response.error()}));
});
