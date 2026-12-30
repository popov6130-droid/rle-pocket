const version='rle-pocket-v3',base=self.registration.scope
const files=['./','index.html','app.js','manifest.webmanifest','180.png','192.png','512.png']
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const cache=await caches.open(version)
  await cache.addAll(files.map(f=>new Request(new URL(f,base),{cache:'reload'})))
  await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  await self.clients.claim()
  await caches.delete('rle-pocket-v2')
  if(await caches.has('pocket-v1')){
    const old=await caches.open('pocket-v1')
    await Promise.all(files.map(f=>old.delete(new URL(f,base).href)))
  }
})()))
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||!e.request.url.startsWith(base))return
  e.respondWith(caches.open(version).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))
})
