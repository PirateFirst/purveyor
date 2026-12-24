'use strict';
const CACHE='owp-purveyor-compute-16';
const SHELL=['../locale.js','./','./index.html','./styles.css','./app.mjs','./i18n.mjs','./model.mjs','./manifest.webmanifest','./assets/regenesis-mark.svg','./assets/regenesis-motion.svg','./assets/icon-192.png','./assets/icon-512.png','./assets/community.svg','./assets/recovery-dawn.webp','./assets/recovery-dawn-small.webp','./assets/portrait-river.svg','./assets/portrait-sage.svg','./assets/animal.svg','./assets/sanctuary.svg','./assets/purveyor-coast.svg','./assets/love-pirates-feature.webp','./assets/purveyor-comic.webp','./assets/purveyor-stage.svg','./assets/purveyor-cenote.svg','./assets/care.svg','./assets/heading.woff','./assets/body.woff','./assets/strong.woff'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('owp-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin||!SHELL.some(p=>new URL(p,self.registration.scope).pathname===u.pathname)) return;
  if(e.request.mode==='navigate') e.respondWith(fetch(e.request).then(r=>r.ok?r:caches.match('./index.html').then(x=>x||r)).catch(()=>caches.match('./index.html')));
  else e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)));
});
