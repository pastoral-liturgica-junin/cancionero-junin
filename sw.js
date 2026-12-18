const VERSION="cancionero-shell-v10";
const SHELL=["./","./index.html","./style.css","./app.js","./manifest.json","./icon-512.png","./banner-junin.jpg","./parroquia.jpg","./parroquia-2.jpg","./parroquia-3.jpg","./parroquia-4.jpg","./fondo-1.jpg","./fondo-2.jpg","./fondo-3.jpg","./misas.json"];
self.addEventListener("install",e=>e.waitUntil(caches.open(VERSION).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k!==VERSION&&k!=="canciones-data"&&k!=="misas-data")await caches.delete(k);await self.clients.claim()})()));
self.addEventListener("fetch",e=>{
 const u=new URL(e.request.url);if(u.origin!==location.origin)return;
 if(u.pathname.endsWith("canciones.json")||u.pathname.endsWith("misas.json")){
  const cacheName=u.pathname.endsWith("misas.json")?"misas-data":"canciones-data";
  e.respondWith((async()=>{const cache=await caches.open(cacheName);try{const fresh=await fetch(e.request);if(fresh.ok)await cache.put(e.request,fresh.clone());return fresh}catch(err){const old=await cache.match(e.request);if(old)return old;throw err}})());return;
 }
 if(e.request.method!=="GET")return;
 e.respondWith((async()=>{const cache=await caches.open(VERSION),hit=await cache.match(e.request);if(hit)return hit;const res=await fetch(e.request);if(res.ok)cache.put(e.request,res.clone());return res})());
});
