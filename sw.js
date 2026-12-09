/* 工地相機 V2：離線快取。改版時把 VER 改掉 */
const VER='gdcam-v2-005';
const FILES=['./','index.html','css/app.css','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/icon-180.png',
  'js/core.js','js/office.js','js/wm.js','js/cam.js','js/album.js','js/report.js','js/scan.js','js/video.js','js/tools.js','js/settings.js','js/main.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VER).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VER&&k!=='gdcam-fonts').map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET')return;
  /* 字型：快取優先 */
  if(/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)){e.respondWith(caches.open('gdcam-fonts').then(async c=>{const r=await c.match(e.request);if(r)return r;try{const n=await fetch(e.request);if(n.ok||n.type==='opaque')c.put(e.request,n.clone());return n}catch(x){return r||Response.error()}}));return}
  if(u.origin!==location.origin)return;
  /* 自己的檔案：網路優先（拿到新版），沒網路用快取 */
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(VER).then(x=>x.put(e.request,c))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('index.html'))));
});
