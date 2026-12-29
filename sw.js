const version='pocket-v1',base=self.registration.scope
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(['./','index.html','app.js','manifest.webmanifest','180.png','192.png','512.png'])).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{if(e.request.url.startsWith(base))e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))})
