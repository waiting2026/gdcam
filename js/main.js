/* 工地相機 V2：啟動 */
'use strict';
(()=>{
const G=window.G;
G.applyTheme();
const prof=()=>{const P=G.cur();G.$('#profTxt').textContent=(P?.name||'選擇案場')};
G.on('project',prof);prof();
G.$('#prof').onclick=async()=>{await G.switchProject();G.refresh()};
G.$$('#tabs button').forEach(b=>b.onclick=()=>G.go(b.dataset.t));
/* 字型載入後重畫（浮水印用到網路字型） */
document.fonts&&document.fonts.ready.then(()=>{G.emit('fields')});
/* 離線用：Service Worker */
if('serviceWorker' in navigator&&location.protocol==='https:'){navigator.serviceWorker.register('sw.js').then(r=>{r.addEventListener('updatefound',()=>{const w=r.installing;w&&w.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)G.toast('有新版本，關掉 App 再打開就會更新')})})}).catch(()=>{})}
/* 網址參數：?go=album 等（桌面捷徑用） */
const q=new URLSearchParams(location.search);
G.go(q.get('go')||'home');
if(q.get('cam')==='1')setTimeout(()=>G.cam.open(),300);
if(!G.S.tutorial)setTimeout(()=>{G.ask('第一次使用？','看說明','30 秒看完怎麼用').then(ok=>{if(ok)G.help();else{G.S.tutorial=1;G.save()}})},600);
})();
