/* 工地相機 V2：共用底層（工具、設定、資料庫、介面小元件、頁面切換） */
'use strict';
(()=>{
const G=window.G={};
G.ver='2.0.0';
G.$=(s,r=document)=>r.querySelector(s);
G.$$=(s,r=document)=>[...r.querySelectorAll(s)];
G.esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
G.pad=n=>String(n).padStart(2,'0');
G.WK='日一二三四五六';
G.FONTS={sans:'"Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif',serif:'"Noto Serif TC","PMingLiU","Songti TC",serif',kai:'"DFKai-SB","BiauKai","Kaiti TC","STKaiti","KaiTi",serif'};
G.FONT=G.FONTS.sans;
const pad=G.pad;
G.dkey=t=>{const d=new Date(t);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};   // 2026-12-07
G.mkey=t=>G.dkey(t).slice(0,7);                                                                          // 2026-12
G.fDate=t=>{const d=new Date(t);return d.getFullYear()+'/'+pad(d.getMonth()+1)+'/'+pad(d.getDate())};    // 2026/12/07
G.fTime=t=>{const d=new Date(t);return pad(d.getHours())+':'+pad(d.getMinutes())};                       // 14:05
G.fD=t=>G.fDate(t)+'（'+G.WK[new Date(t).getDay()]+'）';                                                  // 2026/12/07（一）
G.fDT=t=>G.fDate(t)+' '+G.fTime(t);
G.uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
G.clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
G.sleep=ms=>new Promise(r=>setTimeout(r,ms));
G.LS={get(k,d){try{const v=localStorage.getItem('gdcam2_'+k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem('gdcam2_'+k,JSON.stringify(v))}catch(e){}}};

/* ---------- 設定 ---------- */
G.WF=[['company','公司'],['project','工程名稱'],['address','工程地址'],['building','棟別'],['area','工作區域'],['item','工項'],['work','工作內容'],['contractor','廠商'],['by','拍攝人'],['date','日期'],['time','時間'],['loc','地點'],['gps','座標'],['weather','天氣'],['cat','類別'],['note','備註']];
G.CATS=['施工','查驗','缺失','進場','其他'];
const DEF={
  companies:[{id:'c1',name:'大舜工程',logo:''}],
  projects:[{id:'j1',name:'A案 新建工程',address:'',cid:'c1',created:Date.now()}],
  active:'j1',
  F:{by:'',area:'',item:'',work:'',contractor:'',building:'',loc:'',note:'',weather:'',cat:'施工',stage:'',custom:{}},
  lists:{by:[],area:['B1 停車場','1F 大廳','RF 機房'],item:['消防','給排水','電氣','空調'],work:['管線固定檢查','配電盤安裝','消防撒水頭查驗'],contractor:[],building:['A棟','B棟'],loc:[],note:['待改善','已改善','合格']},
  wm:{tpl:'board',title:'',x:0,y:1,size:1,opacity:.9,font:'sans',color:'#ffffff',
      order:['project','address','building','area','item','work','contractor','by','date','time','loc','gps','weather','cat','note'],
      show:{company:1,project:1,area:1,work:1,by:1,date:1,time:1,weather:1,loc:1,note:1,cat:0,address:0,building:0,item:0,contractor:0,gps:0},
      custom:[]},
  cam:{ratio:'4:3',grid:1,level:1,quality:'std',lens:'',facing:'environment',hand:'r',autoLoc:1,autoWx:1,sound:1},
  theme:'auto',accent:'#f2b705',
  tutorial:0
};
function merge(d,s){if(s==null||typeof s!=='object'||Array.isArray(d))return s===undefined?d:s;const o={...d};for(const k in s)o[k]=(k in d&&d[k]&&typeof d[k]==='object'&&!Array.isArray(d[k]))?merge(d[k],s[k]):s[k];return o}
G.DEF=DEF;
G.S=merge(JSON.parse(JSON.stringify(DEF)),G.LS.get('S',{}));
G.save=()=>G.LS.set('S',G.S);
G.proj=id=>G.S.projects.find(p=>p.id===id);
G.cur=()=>G.proj(G.S.active)||G.S.projects[0];
G.comp=id=>G.S.companies.find(c=>c.id===id)||G.S.companies[0];
/* 現在要套在新照片上的資料（快照） */
G.fieldsNow=()=>{const P=G.cur()||{},C=G.comp(P.cid)||{},F=G.S.F;
  return {pid:P.id,project:P.name||'',address:P.address||'',company:C.name||'',logo:C.logo||'',
    by:F.by,area:F.area,item:F.item,work:F.work,contractor:F.contractor,building:F.building,loc:F.loc,note:F.note,weather:F.weather,
    cat:F.cat,stage:F.stage,lat:F.lat,lng:F.lng,custom:{...(F.custom||{})}}};
/* 把用過的值記到常用清單 */
G.remember=f=>{for(const k of Object.keys(G.S.lists)){const v=String(f[k]||'').trim();if(!v)continue;G.S.lists[k]=[v,...G.S.lists[k].filter(x=>x!==v)].slice(0,20)}G.save()};

/* ---------- 事件 ---------- */
const EV={};
G.on=(e,fn)=>{(EV[e]=EV[e]||[]).push(fn)};
G.off=(e,fn)=>{if(EV[e])EV[e]=EV[e].filter(f=>f!==fn)};
G.emit=(e,d)=>{(EV[e]||[]).forEach(fn=>{try{fn(d)}catch(x){console.error(x)}})};

/* ---------- 資料庫（IndexedDB）----------
   p 照片 {id,t,pid,blob,w,h,f,wm,marks,rot,crop,grp,hash,v}
   v 影片 {id,t,pid,blob,mime,dur,thumb(Blob),f,name}
   d 掃描文件 {id,t,pid,name,pages:[Blob jpeg]}
   r 紀錄 {id,type:'labor'|'tool'|'mat'|'calc'|'plan',pid,t,date,data}         */
const STORES=['p','v','d','r'];
let db=null;const mem={p:new Map(),v:new Map(),d:new Map(),r:new Map()};
G.dbReady=new Promise(res=>{try{const q=indexedDB.open('gdcam2',1);q.onupgradeneeded=()=>STORES.forEach(s=>{if(!q.result.objectStoreNames.contains(s))q.result.createObjectStore(s,{keyPath:'id'})});q.onsuccess=()=>{db=q.result;res(true)};q.onerror=()=>res(false)}catch(e){res(false)}});
const tx=(s,m,fn)=>new Promise((res,rej)=>{try{const t=db.transaction(s,m),q=fn(t.objectStore(s));t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)}catch(e){rej(e)}});
G.db={
  async all(s){await G.dbReady;if(db){try{return await tx(s,'readonly',o=>o.getAll())}catch(e){}}return [...mem[s].values()]},
  async get(s,id){await G.dbReady;if(db){try{return await tx(s,'readonly',o=>o.get(id))}catch(e){}}return mem[s].get(id)},
  async put(s,o){await G.dbReady;if(db){await tx(s,'readwrite',st=>st.put(o))}else mem[s].set(o.id,o);G.dirty(s);return o},
  async del(s,id){await G.dbReady;if(db){await tx(s,'readwrite',st=>st.delete(id))}else mem[s].delete(id);G.dirty(s)},
  async clear(s){await G.dbReady;if(db){await tx(s,'readwrite',st=>st.clear())}else mem[s].clear();G.dirty(s)}
};
/* 快取的清單（依時間新到舊） */
const CACHE={};
G.dirty=s=>{delete CACHE[s];G.emit('data:'+s)};
G.list=async s=>{if(!CACHE[s])CACHE[s]=(await G.db.all(s)).sort((a,b)=>(b.t||0)-(a.t||0));return CACHE[s]};
G.photos=()=>G.list('p');
G.records=async(type,pid)=>(await G.list('r')).filter(r=>r.type===type&&(!pid||r.pid===pid));

/* ---------- 介面小元件 ---------- */
G.css=s=>{const e=document.createElement('style');e.textContent=s;document.head.appendChild(e)};
G.toast=t=>{const m=document.createElement('div');m.className='toast';m.textContent=t;document.body.appendChild(m);setTimeout(()=>m.remove(),2600)};
G.busy=t=>{let b=document.getElementById('busy');if(t===false){b&&b.remove();return}if(!b){b=document.createElement('div');b.id='busy';b.className='busy';document.body.appendChild(b)}b.textContent=t};
/* 下方彈出視窗：回傳外層元素，o.close() 關閉 */
G.sheet=(html,opt={})=>{const o=document.createElement('div');o.className='ov';o.innerHTML='<div class="sheet">'+html+'</div>';o.close=()=>{o.remove();opt.onClose&&opt.onClose()};
  o.addEventListener('click',e=>{if(e.target===o&&!opt.modal)o.close()});document.body.appendChild(o);return o};
/* 全螢幕頁：回傳 {el, body, close} */
G.full=(title,opt={})=>{const o=document.createElement('div');o.className='fpage';o.innerHTML='<div class="fh"><button class="back" type="button">← 返回</button><h2>'+G.esc(title)+'</h2><span class="fx"></span></div><div class="fb"></div>';
  document.body.appendChild(o);document.body.style.overflow='hidden';
  const r={el:o,body:o.querySelector('.fb'),extra:o.querySelector('.fx'),close(){o.remove();if(!document.querySelector('.fpage'))document.body.style.overflow='';opt.onClose&&opt.onClose()}};
  o.querySelector('.back').onclick=()=>r.close();return r};
G.ask=(msg,ok='確定',sub='')=>new Promise(r=>{const o=G.sheet('<h3>'+G.esc(msg)+'</h3>'+(sub?'<p class="hint">'+G.esc(sub)+'</p>':'')+'<div class="g2" style="margin-top:16px"><button class="btn line" data-a="0" type="button">取消</button><button class="btn pri" data-a="1" type="button">'+G.esc(ok)+'</button></div>',{onClose:()=>r(false)});
  o.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{o.remove();r(b.dataset.a==='1')})});
/* 輸入一個值：opt {value, list:[常用], placeholder, type, multi} → 字串或 null */
G.input=(title,opt={})=>new Promise(r=>{let done=false;const fin=v=>{if(done)return;done=true;o.remove();r(v)};
  const tag=opt.multi?'<textarea id="giv" placeholder="'+G.esc(opt.placeholder||'')+'">'+G.esc(opt.value||'')+'</textarea>':'<input id="giv" type="'+(opt.type||'text')+'" value="'+G.esc(opt.value||'')+'" placeholder="'+G.esc(opt.placeholder||'')+'">';
  const o=G.sheet('<h3>'+G.esc(title)+'</h3>'+tag+(opt.list&&opt.list.length?'<div class="recent" style="flex-wrap:wrap">'+opt.list.map(v=>'<button type="button">'+G.esc(v)+'</button>').join('')+'</div>':'')+
    '<div class="g2" style="margin-top:14px"><button class="btn line" data-a="clr" type="button">'+(opt.clear===false?'取消':'清空')+'</button><button class="btn pri" data-a="ok" type="button">好</button></div>',{onClose:()=>fin(null)});
  const i=o.querySelector('#giv');setTimeout(()=>i.focus(),60);
  o.querySelectorAll('.recent button').forEach(b=>b.onclick=()=>fin(b.textContent));
  o.querySelector('[data-a=ok]').onclick=()=>fin(i.value.trim());
  o.querySelector('[data-a=clr]').onclick=()=>fin(opt.clear===false?null:'');
  if(!opt.multi)i.onkeydown=e=>{if(e.key==='Enter')fin(i.value.trim())}});
/* 選一個：items [[value,label]] → value 或 null */
G.pick=(title,items,cur)=>new Promise(r=>{const o=G.sheet('<h3>'+G.esc(title)+'</h3><div class="list">'+items.map(([v,l],i)=>'<button type="button" class="btn '+(v===cur?'pri':'line')+'" data-i="'+i+'" style="justify-content:flex-start">'+G.esc(l)+'</button>').join('')+'</div>',{onClose:()=>r(null)});
  o.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{o.remove();r(items[+b.dataset.i][0])})});

/* ---------- 圖片 ---------- */
G.loadImg=src=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=src});
G.blobImg=async b=>{const u=URL.createObjectURL(b);try{return await G.loadImg(u)}finally{setTimeout(()=>URL.revokeObjectURL(u),3000)}};
const IMG=new Map();
G.imgOf=async p=>{const k=p.id+':'+(p.bv||0);if(!IMG.has(k)){if(IMG.size>60)IMG.delete(IMG.keys().next().value);IMG.set(k,await G.blobImg(p.blob))}return IMG.get(k)};
const LOGO=new Map();
G.logoImg=src=>{if(!src)return null;if(LOGO.has(src))return LOGO.get(src);LOGO.set(src,null);G.loadImg(src).then(i=>{LOGO.set(src,i);G.emit('logo')}).catch(()=>{});return null};
G.canvasBlob=(c,q=.88,type='image/jpeg')=>new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(new Error('toBlob')),type,q));
G.shrink=async(src,max,q=.88)=>{const im=src instanceof Blob?await G.blobImg(src):src;const s=Math.min(1,max/Math.max(im.naturalWidth||im.width,im.naturalHeight||im.height));const c=document.createElement('canvas');c.width=Math.round((im.naturalWidth||im.width)*s);c.height=Math.round((im.naturalHeight||im.height)*s);c.getContext('2d').drawImage(im,0,0,c.width,c.height);return G.canvasBlob(c,q)};
G.u8=async b=>new Uint8Array(await b.arrayBuffer());
G.dataUrl=b=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b)});
G.QUAL={high:[4000,.92],std:[2400,.86],save:[1600,.78]};

/* ---------- 存檔／分享 ----------
   G.out(blob, 檔名)：手機上優先跳「分享」（可存到照片、LINE、檔案），不行就直接下載 */
G.isIOS=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
G.download=(blob,name)=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000)};
G.canShareFiles=files=>{try{return !!(navigator.canShare&&navigator.canShare({files}))}catch(e){return false}};
G.out=async(blob,name,opt={})=>{const files=[new File([blob],name,{type:blob.type||'application/octet-stream'})];
  if(opt.share!==false&&G.canShareFiles(files)&&(G.isIOS||opt.share)){try{await navigator.share({files,title:name});return true}catch(e){if(e.name==='AbortError')return false}}
  G.download(blob,name);return true};
G.outMany=async(list,zipName)=>{/* list [{blob,name}] 多個檔案：能分享就一起分享，不行就打包 zip */
  const files=list.map(x=>new File([x.blob],x.name,{type:x.blob.type}));
  if(G.canShareFiles(files)){try{await navigator.share({files});return}catch(e){if(e.name==='AbortError')return}}
  if(list.length===1)return G.download(list[0].blob,list[0].name);
  const z=await G.zip.make(await Promise.all(list.map(async x=>({name:x.name,data:await G.u8(x.blob)}))));G.download(z,zipName||'檔案.zip')};
G.safeName=s=>String(s||'').replace(/[\\/:*?"<>|]+/g,'_').trim()||'檔案';

/* ---------- 頁面 ---------- */
G.pages={};
G.page=(name,render)=>{G.pages[name]=render};
G.tab='home';
G.go=(t,arg)=>{G.tab=t;G.$$('#main>section').forEach(s=>s.classList.toggle('hide',s.dataset.pg!==t));G.$$('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===t));
  window.scrollTo(0,0);const el=document.getElementById('pg-'+t);if(G.pages[t])Promise.resolve(G.pages[t](el,arg)).catch(e=>{console.error(e);G.toast('出錯了：'+e.message)})};
G.refresh=()=>G.go(G.tab);

/* ---------- 定位、天氣 ---------- */
G.WX={0:'晴',1:'晴',2:'多雲',3:'陰',45:'霧',48:'霧',51:'毛毛雨',53:'毛毛雨',55:'毛毛雨',61:'雨',63:'雨',65:'大雨',66:'雨',67:'大雨',71:'雪',73:'雪',75:'雪',80:'陣雨',81:'陣雨',82:'大雨',95:'雷雨',96:'雷雨',99:'雷雨'};
G.locate=(timeout=8000)=>new Promise(res=>{if(!navigator.geolocation)return res(null);navigator.geolocation.getCurrentPosition(p=>res({lat:p.coords.latitude,lng:p.coords.longitude,acc:p.coords.accuracy}),()=>res(null),{enableHighAccuracy:true,timeout,maximumAge:60000})});
G.address=async(lat,lng)=>{try{const r=await fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=17&accept-language=zh-TW&lat='+lat+'&lon='+lng);const j=await r.json();const a=j.address||{};
  const s=[a.city||a.county||'',a.town||a.suburb||a.city_district||a.district||'',a.road||'',a.house_number?a.house_number+'號':''].join('');return s||j.display_name||''}catch(e){return ''}};
G.weather=async(lat,lng)=>{try{const r=await fetch('https://api.open-meteo.com/v1/forecast?current=temperature_2m,weather_code&timezone=auto&latitude='+lat+'&longitude='+lng);const j=await r.json();const c=j.current;return (G.WX[c.weather_code]||'')+' '+Math.round(c.temperature_2m)+'°C'}catch(e){return ''}};

/* ---------- 主題 ---------- */
G.applyTheme=()=>{const t=G.S.theme,dark=t==='dark'||(t==='auto'&&matchMedia('(prefers-color-scheme:dark)').matches);document.documentElement.dataset.theme=dark?'dark':'light';
  const a=G.S.accent||'#f2b705';document.documentElement.style.setProperty('--acc',a);
  const n=parseInt(a.slice(1),16),lum=((n>>16)*299+((n>>8)&255)*587+(n&255)*114)/1000;document.documentElement.style.setProperty('--accInk',lum>150?'#1b1d1e':'#ffffff')};
matchMedia('(prefers-color-scheme:dark)').addEventListener?.('change',G.applyTheme);

/* ---------- 儲存空間 ---------- */
G.storage=async()=>{try{const e=await navigator.storage.estimate();return {used:e.usage||0,quota:e.quota||0,free:(e.quota||0)-(e.usage||0)}}catch(e){return null}};
G.mb=b=>(b/1048576).toFixed(b>1e8?0:1)+' MB';
try{navigator.storage?.persist?.()}catch(e){}

/* ---------- 共用圖示 ---------- */
const I=(p,sw=2.2)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+sw+'" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>';
G.IC={
  cam:I('<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>'),
  img:I('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m3 16 5-5 4 4 3-3 6 6"/><circle cx="15.5" cy="8.5" r="1.5"/>'),
  video:I('<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m16 10 6-3v10l-6-3z"/>'),
  scan:I('<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10"/>'),
  word:I('<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 12l1.5 6 1.5-4 1.5 4 1.5-6"/>'),
  excel:I('<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9.5 12l5 6m0-6-5 6"/>'),
  pdf:I('<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 17v-5h1.5a1.5 1.5 0 0 1 0 3H9"/>'),
  dl:I('<path d="M12 4v11m0 0-4-4m4 4 4-4M5 19h14"/>'),
  share:I('<path d="M12 3v12M8 7l4-4 4 4M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7"/>'),
  trash:I('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
  edit:I('<path d="M4 20h4L19 9l-4-4L4 16z"/>'),
  plus:I('<path d="M12 5v14M5 12h14"/>'),
  mic:I('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  calc:I('<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M8 6h8M8 11h2M14 11h2M8 15h2M14 15h2M8 19h2M14 19h2"/>'),
  users:I('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>'),
  drill:I('<path d="M3 8h11v6H3zM14 10h4l3 1M7 14l-1 7h4l1-7"/>'),
  box:I('<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>'),
  shield:I('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="m9 12 2 2 4-4"/>'),
  truck:I('<path d="M2 6h11v10H2zM13 9h5l3 4v3h-8"/><circle cx="6" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>'),
  ruler:I('<path d="M3 17 17 3l4 4L7 21z"/><path d="m7 13 2 2M10 10l2 2M13 7l2 2"/>'),
  search:I('<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>'),
  check:I('<path d="m5 12 5 5 9-10"/>'),
  x:I('<path d="M6 6l12 12M18 6 6 18"/>'),
  folder:I('<path d="M3 6a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/>')
};
})();
