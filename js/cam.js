/* 工地相機 V2：相機畫面（即時浮水印、水平儀、格線、對焦、閃光燈、鏡頭、比例、連拍、錄影）＋「拍照」首頁 */
'use strict';
(()=>{
const G=window.G,esc=G.esc,IC=G.IC;
G.css(`
.cam{position:fixed;inset:0;z-index:35;background:#000;color:#fff;display:flex;flex-direction:column;touch-action:none;user-select:none;-webkit-user-select:none;font-size:15px}
.cam .ct{display:flex;gap:6px;align-items:center;padding:max(8px,env(safe-area-inset-top)) 8px 6px;overflow-x:auto;scrollbar-width:none;flex:none}
.cb{flex:none;background:rgba(255,255,255,.14);border:none;color:#fff;border-radius:12px;min-width:46px;min-height:44px;padding:4px 10px;font-size:15px;font-weight:700;display:flex;align-items:center;justify-content:center;gap:4px;cursor:pointer;white-space:nowrap}
.cb svg{width:22px;height:22px}
.cb.on{background:var(--acc);color:var(--accInk)}
.cb.x{background:rgba(255,255,255,.22)}
.cam .mid{flex:1;display:flex;min-height:0}
.cam .stage{position:relative;flex:1;display:grid;place-items:center;overflow:hidden;min-height:0;min-width:0}
.cam .vf{position:relative;overflow:hidden;background:#151718}
.cam video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transform-origin:50% 50%}
.cam canvas.o{position:absolute;inset:0;width:100%;height:100%}
.cam .msg{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);text-align:center;padding:20px;max-width:90%;font-size:17px;line-height:1.6}
.cam .flash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none;transition:opacity .25s}
.cam .flash.go{opacity:.85;transition:none}
.cam .lv{position:absolute;left:50%;top:10px;transform:translateX(-50%);background:rgba(0,0,0,.55);border-radius:999px;padding:2px 12px;font-weight:900;font-size:16px;pointer-events:none}
.cam .lv.ok{background:#1f7a4d}
.cam .ban{position:absolute;left:8px;right:8px;top:44px;background:rgba(217,45,32,.9);border-radius:10px;padding:6px 10px;font-weight:700;text-align:center;pointer-events:none}
.cam .rect{position:absolute;left:8px;top:10px;background:#d92d20;border-radius:999px;padding:2px 12px;font-weight:900;display:none}
.cam .rect.on{display:block}
.cam .bot{flex:none;padding:6px 8px calc(10px + env(safe-area-inset-bottom))}
.cam .zm{display:flex;justify-content:center;gap:8px;margin-bottom:8px}
.cam .zm button{width:46px;height:46px;border-radius:50%;border:none;background:rgba(255,255,255,.16);color:#fff;font-weight:900;font-size:14px;cursor:pointer}
.cam .zm button.on{background:#fff;color:#000}
.cam .fs{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding:2px 0 8px}
.cam .fs button{flex:none;max-width:70vw;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.25);color:#fff;border-radius:12px;padding:6px 12px;font-size:15px;text-align:left;cursor:pointer;line-height:1.25}
.cam .fs button b{display:block;font-size:12px;color:rgba(255,255,255,.65);font-weight:700}
.cam .fs button span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:700}
.cam .fs button.emp span{color:rgba(255,255,255,.45)}
.cam .sr{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:10px}
.cam .last{width:58px;height:58px;border-radius:12px;border:2px solid rgba(255,255,255,.6);background:#222 center/cover;position:relative;cursor:pointer}
.cam .last i{position:absolute;right:-8px;top:-8px;background:var(--acc);color:var(--accInk);font-style:normal;font-weight:900;font-size:13px;border-radius:999px;padding:1px 7px}
.cam .shut{width:80px;height:80px;border-radius:50%;border:5px solid #fff;background:#fff;box-shadow:inset 0 0 0 4px #000;cursor:pointer;justify-self:center}
.cam .shut:active{transform:scale(.94)}
.cam .shut.v{background:#d92d20}
.cam .shut.rec{background:#d92d20;border-radius:22px;box-shadow:inset 0 0 0 16px #000}
.cam .lw{display:flex;align-items:center;gap:10px}
.cam .imp{background:rgba(255,255,255,.15);border:none;color:#fff;border-radius:12px;width:58px;height:58px;font-size:12px;font-weight:800;line-height:1.15;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;cursor:pointer}
.cam .imp svg{width:20px;height:20px}
.cam.land .lw{flex-direction:column}
.cam .md{display:flex;justify-content:flex-end;gap:6px}
.cam .md button{white-space:nowrap;background:none;border:none;color:rgba(255,255,255,.6);font-weight:900;font-size:16px;padding:8px 6px;cursor:pointer}
.cam .md button.on{color:var(--acc)}
.cam .side{display:none}
.cam.land{flex-direction:row}
.cam.land .ct{flex-direction:column;padding:max(8px,env(safe-area-inset-top)) 6px max(8px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left));overflow-y:auto}
.cam.land .mid{flex-direction:row}
.cam.land .bot{width:230px;display:flex;flex-direction:column;justify-content:center;padding:8px max(8px,env(safe-area-inset-right)) 8px 8px}
.cam.land .fs{flex-direction:column;overflow-y:auto;max-height:38vh}
.cam.land .fs button{max-width:none}
.cam.land .md{flex-direction:column;align-items:flex-end;gap:0}
.cam.land.lh{flex-direction:row-reverse}
.cam.land.lh .bot{padding:8px 8px 8px max(8px,env(safe-area-inset-left))}
.cam .focus{position:absolute;width:70px;height:70px;border:2px solid var(--acc);border-radius:8px;transform:translate(-50%,-50%);pointer-events:none;transition:opacity .6s}
.hm .big{font-size:22px;min-height:76px;border-radius:18px}
.hm .pv{position:relative;border-radius:14px;overflow:hidden;background:#2b2f31;aspect-ratio:4/3;margin-bottom:10px}
.hm .pv canvas{width:100%;height:100%;display:block}
.hm .pv .tag{position:absolute;top:10px;left:10px;background:rgba(0,0,0,.6);color:#fff;font-size:13px;padding:3px 10px;border-radius:999px}
.hm .strip{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none}
.hm .strip img{width:72px;height:72px;border-radius:10px;object-fit:cover;flex:none;cursor:pointer;background:var(--line)}
.hm .fl{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}
.hm .fl button{background:var(--field);border:1.5px solid var(--line);border-radius:12px;padding:8px 12px;text-align:left;cursor:pointer;min-height:58px;line-height:1.3}
.hm .fl button b{display:block;font-size:13px;color:var(--sub)}
.hm .fl button span{display:block;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hm .fl button.emp span{color:var(--sub);font-weight:500}
.hm .df{display:flex;align-items:center;gap:10px;border-left:4px solid var(--red)}
`);

/* ---------- 欄位編輯（相機和首頁共用） ---------- */
const FK=[['company','公司／LOGO'],['area','工作區域'],['work','工作內容'],['note','備註'],['cat','類別'],['_t','時間'],['item','工項'],['building','棟別'],['contractor','廠商'],['loc','地點'],['weather','天氣'],['by','拍攝人']];
G.fieldKeys=()=>[...FK,...(G.S.wm.custom||[]).map(c=>[c.id,c.label])];
G.fieldVal=k=>{const F=G.S.F;if(k==='company'){const c=G.comp(G.cur()?.cid);return c?(c.name||'')+(c.logo?'（有 LOGO）':''):''}if(k==='_t')return G.tmText(F.tm);if(k==='cat')return (F.cat||'')+(F.stage?'・'+F.stage:'');if(k.startsWith('c_'))return (F.custom||{})[k]||'';return F[k]||''};
G.editField=async k=>{const F=G.S.F,lab=Object.fromEntries(G.fieldKeys())[k];
  if(k==='company')return G.editCompany();
  if(k==='_t'){const tm=F.tm||{};const r=await G.pickTime({title:'浮水印時間',cam:1,t:tm.date?G.applyDT(Date.now(),tm.date,tm.time):Date.now(),keepTime:!tm.time});if(r==null)return false;
    if(r==='now'||(!r.date&&!r.time))delete F.tm;else F.tm=r;G.save();G.emit('fields');G.toast(F.tm?'之後拍的照片都用指定時間':'已改回現在時間');return true}
  if(k==='cat'){const c=await G.pick('類別',G.CATS.map(x=>[x,x]),F.cat);if(c==null)return false;F.cat=c;
    if(c==='缺失'){const s=await G.pick('缺失階段',[['改善前','改善前（發現缺失）'],['改善中','改善中'],['改善後','改善後']],F.stage||'改善前');F.stage=s||'改善前'}else F.stage='';G.save();G.emit('fields');return true}
  if(k==='weather'){const v=await G.input('天氣',{value:F.weather,list:['晴','多雲','陰','雨','大雨','陣雨','雷雨']});if(v==null)return false;F.weather=v;G.save();G.emit('fields');return true}
  const list=k.startsWith('c_')?(G.S.lists[k]||[]):(G.S.lists[k]||[]);
  const v=await G.input(lab,{value:G.fieldVal(k),list,multi:k==='note'||k==='work'});if(v==null)return false;
  if(k.startsWith('c_')){F.custom=F.custom||{};F.custom[k]=v;if(v){G.S.lists[k]=[v,...(G.S.lists[k]||[]).filter(x=>x!==v)].slice(0,20)}}else F[k]=v;
  if(k==='loc')F.locManual=1;
  G.save();G.emit('fields');return true};

/* ---------- 公司名稱＋LOGO（首頁、相機直接改） ---------- */
const LS='width:96px;height:96px;border-radius:12px;border:1.5px dashed var(--line);display:grid;place-items:center;overflow:hidden;background:#fff;color:#888;font-weight:700;flex:none';
G.editCompany=()=>new Promise(res=>{const P=G.cur(),c=G.comp(P?.cid);if(!P||!c)return res(false);let logo=c.logo||'',done=false;
  const others=G.S.companies.filter(x=>x.id!==c.id);
  const o=G.sheet('<h3>浮水印的公司和 LOGO</h3><label class="l">公司名稱</label><input type="text" id="ecn" value="'+esc(c.name)+'">'+
    '<label class="l">LOGO</label><div class="row" style="gap:12px;align-items:center"><div id="ecl" style="'+LS+'"></div><div style="flex:1;display:grid;gap:8px"><button class="btn line" type="button" data-a="up">換 LOGO 圖片</button><button class="btn line" type="button" data-a="rm">拿掉 LOGO</button></div></div>'+
    (others.length?'<label class="l">或改用其他公司</label><div class="recent" style="flex-wrap:wrap">'+others.map(x=>'<button type="button" data-c="'+x.id+'">'+esc(x.name)+'</button>').join('')+'</div>':'')+
    '<div class="g2" style="margin-top:16px"><button class="btn line" type="button" data-a="0">取消</button><button class="btn pri" type="button" data-a="1">好</button></div>',{onClose:()=>fin(false)});
  function fin(v){if(done)return;done=true;o.remove();res(v)}
  const show=()=>o.querySelector('#ecl').innerHTML=logo?'<img src="'+logo+'" style="width:100%;height:100%;object-fit:contain">':'沒有';show();
  o.querySelector('[data-a=up]').onclick=()=>{const i=document.createElement('input');i.type='file';i.accept='image/*';i.onchange=async()=>{const f=i.files[0];if(!f)return;try{const im=await G.blobImg(f);const s=Math.min(1,320/Math.max(im.width,im.height)),cv=document.createElement('canvas');cv.width=Math.round(im.width*s);cv.height=Math.round(im.height*s);cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);logo=cv.toDataURL('image/png');show()}catch(e){G.toast('這張圖讀不到，換一張試試')}};i.click()};
  o.querySelector('[data-a=rm]').onclick=()=>{logo='';show()};
  o.querySelector('[data-a="0"]').onclick=()=>fin(false);
  const after=async()=>{const nc=G.comp(P.cid);G.save();G.emit('fields');G.emit('logo');
    const ps=(await G.photos()).filter(p=>p.pid===P.id&&(p.f.company!==nc.name||(p.f.logo||'')!==(nc.logo||'')));
    if(ps.length&&await G.ask('這個案場有 '+ps.length+' 張舊照片，要一起換成新的公司名稱和 LOGO 嗎？','一起換')){for(const p of ps){p.f.company=nc.name;p.f.logo=nc.logo;p.v=(p.v||0)+1;await G.db.put('p',p)}G.emit('logo');G.toast('已更新 '+ps.length+' 張')}};
  o.querySelectorAll('[data-c]').forEach(b=>b.onclick=async()=>{P.cid=b.dataset.c;fin(true);G.toast('這個案場改用「'+G.comp(P.cid).name+'」');await after()});
  o.querySelector('[data-a="1"]').onclick=async()=>{const n=o.querySelector('#ecn').value.trim();if(!n){G.toast('公司名稱不能空白');return}
    c.name=n;c.logo=logo;fin(true);G.toast('已儲存');await after()}});

/* ---------- 浮水印時間 ---------- */
const pad=n=>String(n).padStart(2,'0');
G.dStr=t=>{const d=new Date(t);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
G.tStr=t=>{const d=new Date(t);return pad(d.getHours())+':'+pad(d.getMinutes())};
/* 把時間 t 的日期／時分換掉（空白就保留原本的） */
G.applyDT=(t,date,time)=>{const o=new Date(t);let y=o.getFullYear(),m=o.getMonth()+1,d=o.getDate(),h=o.getHours(),mi=o.getMinutes();
  if(date)[y,m,d]=date.split('-').map(Number);if(time)[h,mi]=time.split(':').map(Number);return new Date(y,m-1,d,h,mi,o.getSeconds(),o.getMilliseconds()).getTime()};
/* 拍照用的時間：有指定就用指定的 */
G.shotTime=(now=Date.now())=>{const tm=G.S.F.tm;return tm&&(tm.date||tm.time)?G.applyDT(now,tm.date,tm.time):now};
G.tmText=tm=>{if(!tm||!(tm.date||tm.time))return '現在時間';return '指定 '+(tm.date?tm.date.slice(5).replace('-','/')+' ':'')+(tm.time||'')};
const IS='width:100%;font-size:19px;padding:11px;border:1.5px solid var(--line);border-radius:12px;background:var(--field);color:var(--ink)';
/* 時間選擇：回傳 null（取消）、'now'、或 {date,time} */
G.pickTime=(o={})=>new Promise(res=>{let done=false;const fin=v=>{if(done)return;done=true;s.remove();res(v)};const t=o.t||Date.now();
  const s=G.sheet('<h3>'+esc(o.title||'修改時間')+'</h3>'+
    (o.multi?'<p class="hint">一次改 '+o.n+' 張。「時間」空白＝每張保留原本的幾點幾分，只改日期。</p>':o.cam?'<p class="hint">設定後，之後拍的照片都用這個日期／時間，直到按「改回現在時間」。「時間」空白＝幾點幾分照實際，只改日期。</p>':'')+
    '<label class="l">日期</label><input type="date" data-k="d" value="'+(o.multi?'':G.dStr(t))+'" style="'+IS+'">'+
    '<label class="l">時間（幾點幾分）</label><input type="time" data-k="t" value="'+(o.multi||o.keepTime?'':G.tStr(t))+'" style="'+IS+'">'+
    (o.cam?'<button class="btn line full" type="button" data-a="now" style="margin-top:14px">改回現在時間（自動）</button>':'')+
    '<div class="g2" style="margin-top:14px"><button class="btn line" type="button" data-a="0">取消</button><button class="btn pri" type="button" data-a="1">好</button></div>',{onClose:()=>fin(null)});
  s.querySelector('[data-a="0"]').onclick=()=>fin(null);
  s.querySelector('[data-a=now]')?.addEventListener('click',()=>fin('now'));
  s.querySelector('[data-a="1"]').onclick=()=>{const d=s.querySelector('[data-k=d]').value,tt=s.querySelector('[data-k=t]').value;if(!o.cam&&!d&&!tt){G.toast('請選日期或時間');return}fin({date:d,time:tt})}});

/* ---------- 定位＋天氣 ---------- */
let locBusy=false;
G.autoLocate=async(force)=>{if(locBusy)return;const C=G.S.cam,F=G.S.F;if(!force&&!C.autoLoc&&!C.autoWx)return;locBusy=true;
  try{const p=await G.locate();if(!p)return;F.lat=p.lat;F.lng=p.lng;
    const [a,w]=await Promise.all([(C.autoLoc&&(!F.locManual||force))?G.address(p.lat,p.lng):'',C.autoWx?G.weather(p.lat,p.lng):'']);
    if(a){F.loc=a;F.locManual=0}if(w)F.weather=w;G.save();G.emit('fields')}finally{locBusy=false}};

/* ---------- 讀 JPEG 拍攝時間（EXIF DateTimeOriginal） ---------- */
G.exifTime=async file=>{try{const b=new DataView(await file.slice(0,131072).arrayBuffer());if(b.getUint16(0)!==0xFFD8)return 0;let o=2;
  while(o<b.byteLength-4){const mk=b.getUint16(o),len=b.getUint16(o+2);if(mk===0xFFE1&&b.getUint32(o+4)===0x45786966){const t=o+10,le=b.getUint16(t)===0x4949,u16=x=>b.getUint16(x,le),u32=x=>b.getUint32(x,le);
      const ifd=(off,tag)=>{const n=u16(t+off);for(let i=0;i<n;i++){const e=t+off+2+i*12;if(u16(e)===tag)return e}return 0};
      let e=ifd(u32(t+4),0x8769);let s='';if(e){const ex=u32(e+8),d=ifd(ex,0x9003);if(d){const p=t+u32(d+8);for(let i=0;i<19;i++)s+=String.fromCharCode(b.getUint8(p+i))}}
      if(!s){const d=ifd(u32(t+4),0x0132);if(d){const p=t+u32(d+8);for(let i=0;i<19;i++)s+=String.fromCharCode(b.getUint8(p+i))}}
      const m=s.match(/(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/);return m?new Date(+m[1],m[2]-1,+m[3],+m[4],+m[5],+m[6]).getTime():0}
    if((mk&0xFF00)!==0xFF00)break;o+=2+len}}catch(e){}return 0};

/* ---------- 新照片 ---------- */
G.newPhoto=async(blob,w,h,t,extra={})=>{const f={...(extra.fields||G.fieldsNow()),...extra.f};
  let grp=extra.grp||'';if(f.cat==='缺失'){if(!f.stage)f.stage='改善前';if(!grp)grp=G.uid()}
  const p={id:G.uid(),t,pid:f.pid,blob,w,h,f,wm:extra.wm??JSON.parse(JSON.stringify(G.S.wm)),marks:[],rot:0,v:0,grp};
  if(extra.nowm)p.nowm=1;
  if(!await G.dbReady)throw new Error('瀏覽器無法儲存照片，請使用手機內建相機');
  await G.db.put('p',p);return p};
/* 相簿照片批次加浮水印 */
G.importPhotos=async(files,opt={})=>{files=[...files].filter(f=>/^image\//.test(f.type)||/\.(jpe?g|png|heic|webp)$/i.test(f.name));if(!files.length)return 0;
  const [max,q]=G.QUAL[G.S.cam.quality]||G.QUAL.std;G.remember(G.S.F);let n=0,bad=0;const nowm=!!opt.nowm,fields=G.fieldsNow(),wm=JSON.parse(JSON.stringify(G.S.wm));
  for(const file of files){G.busy((nowm?'加入照片中 ':'照片加浮水印中 ')+(n+1)+'／'+files.length);try{const t=(await G.exifTime(file))||file.lastModified||Date.now();const b=await G.shrink(file,max,q);const im=await G.blobImg(b);const p=await G.newPhoto(b,im.width,im.height,t,{fields,wm,nowm});G.lastImported=p;n++}catch(e){bad++}}
  G.busy(false);G.toast((nowm?'已加入 ':'已加浮水印 ')+n+' 張'+(bad?'，'+bad+' 張未儲存':''));return n};
/* 從手機相簿加入：選照片 → 問要不要加浮水印 */
G.fromPhone=cb=>pickFiles(async fs=>{if(!fs.length)return;
  const v=await G.pick('已選 '+fs.length+' 張，要加浮水印嗎？',[['wm','加浮水印（用目前案場的資料）'],['raw','不加，照原樣放進來']],'wm');if(!v)return;
  const n=await G.importPhotos(fs,{nowm:v==='raw'});if(cb)cb(n);else G.refresh()});

/* =====================================================================
   相機
   ===================================================================== */
const RATIOS=['4:3','3:4','1:1','16:9','9:16'];
const rv=s=>{const [a,b]=s.split(':').map(Number);return a/b};
let CAM=null;
G.cam={open};
async function open(opt={}){
  if(CAM)return;
  if(!navigator.mediaDevices?.getUserMedia){G.toast('這個瀏覽器不能開相機，改用手機相機拍');return fallbackShot()}
  const C=G.S.cam;const st=await G.storage();if(st&&st.quota&&st.free<200*1048576)G.toast('手機空間快滿了（剩 '+G.mb(st.free)+'），請先匯出舊照片');
  /* 水平儀權限（iOS 要在點擊時要求） */
  try{if(typeof DeviceOrientationEvent!=='undefined'&&DeviceOrientationEvent.requestPermission)await DeviceOrientationEvent.requestPermission().catch(()=>{})}catch(e){}
  const el=document.createElement('div');el.className='cam';
  el.innerHTML=`<div class="ct">
      <button class="cb x" data-a="close" aria-label="關閉">${IC.x}</button>
      <button class="cb" data-a="ratio"></button>
      <button class="cb" data-a="grid">格線</button>
      <button class="cb" data-a="level">水平</button>
      <button class="cb hide" data-a="flash"></button>
      <button class="cb" data-a="wm">浮水印</button>
      <button class="cb" data-a="flip" aria-label="前後鏡頭"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><path d="M9 13a3 3 0 0 1 5.2-2M15 13a3 3 0 0 1-5.2 2M14 9.5l.5 1.6-1.6.4M10 16.5l-.5-1.6 1.6-.4"/></svg></button>
      <button class="cb" data-a="more">更多</button>
    </div>
    <div class="mid"><div class="stage"><div class="vf"><video playsinline muted autoplay></video><canvas class="o o1"></canvas><canvas class="o o2"></canvas><div class="flash"></div><div class="lv hide"></div><div class="rect">● 00:00</div></div><div class="msg">相機開啟中…</div></div></div>
    <div class="bot"><div class="zm"></div><div class="fs"></div>
      <div class="sr"><div class="lw"><div class="last" data-a="last"></div><button class="imp" data-a="imp">${IC.img}手機<br>相簿</button></div><button class="shut" data-a="shut" aria-label="拍照"></button><div class="md"><button data-m="photo">照片</button><button data-m="video">錄影</button></div></div></div>`;
  document.body.appendChild(el);document.body.style.overflow='hidden';
  const q=s=>el.querySelector(s),video=q('video'),vf=q('.vf'),o1=q('.o1'),o2=q('.o2'),msg=q('.msg'),lvEl=q('.lv');
  const S={stream:null,track:null,caps:{},devices:[],facing:C.facing||'environment',zoom:1,hwZoom:false,torch:false,flash:C.flash||'off',mode:opt.mode||'photo',
    count:0,last:null,rec:null,roll:0,flat:null,wmRect:null,u:1,m:0,opt,lastTap:0};
  CAM={el,S};
  if(opt.grp){q('.stage').insertAdjacentHTML('beforeend','<div class="ban">拍缺失「'+esc(opt.stage||'改善後')+'」：'+esc(opt.label||'')+'</div>')}

  /* ---- 開相機 ---- */
  async function start(deviceId){
    stopStream();msg.textContent='相機開啟中…';msg.classList.remove('hide');
    const v={width:{ideal:4032},height:{ideal:3024}};if(deviceId)v.deviceId={exact:deviceId};else v.facingMode={ideal:S.facing};
    try{S.stream=await navigator.mediaDevices.getUserMedia({video:v,audio:false})}
    catch(e){try{S.stream=await navigator.mediaDevices.getUserMedia({video:deviceId?{deviceId:{exact:deviceId}}:{facingMode:S.facing},audio:false})}catch(e2){
      msg.innerHTML='打不開相機。<br>請確認已允許「相機」權限<br>（iPhone：設定 → Safari → 相機 → 允許）<br><br><button class="cb" data-a="fb" style="margin:auto">改用手機內建相機</button>';msg.querySelector('[data-a=fb]').onclick=()=>{close();fallbackShot()};return}}
    S.track=S.stream.getVideoTracks()[0];video.srcObject=S.stream;try{await video.play()}catch(e){}
    S.caps=S.track.getCapabilities?S.track.getCapabilities():{};const set=S.track.getSettings?S.track.getSettings():{};
    S.deviceId=set.deviceId;if(set.facingMode)S.facing=set.facingMode;
    video.style.transform=S.facing==='user'?'scaleX(-1)':'';
    msg.classList.add('hide');
    if(!S.devices.length){try{S.devices=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput')}catch(e){}}
    S.hwZoom=!!S.caps.zoom;S.zoom=1;if(S.hwZoom){try{S.zoom=set.zoom||1}catch(e){}}
    q('[data-a=flash]').classList.toggle('hide',!S.caps.torch);
    await new Promise(r=>video.videoWidth?r():video.addEventListener('loadedmetadata',r,{once:true}));
    layout();drawZoom();applyZoom();
  }
  function stopStream(){if(S.stream)S.stream.getTracks().forEach(t=>t.stop());S.stream=null;S.track=null}

  /* ---- 版面 ---- */
  function land(){return innerWidth>innerHeight}
  function layout(){
    el.classList.toggle('land',land());el.classList.toggle('lh',land()&&C.hand==='l');
    const box=q('.stage').getBoundingClientRect(),r=rv(C.ratio||'4:3');let w=box.width,h=w/r;if(h>box.height){h=box.height;w=h*r}
    vf.style.width=w+'px';vf.style.height=h+'px';const dpr=Math.min(2,devicePixelRatio||1);
    [o1,o2].forEach(c=>{c.width=Math.round(w*dpr);c.height=Math.round(h*dpr)});drawWM();q('[data-a=ratio]').textContent=C.ratio;
    q('[data-a=grid]').classList.toggle('on',!!C.grid);q('[data-a=level]').classList.toggle('on',!!C.level);lvEl.classList.toggle('hide',!C.level);
    q('[data-a=flash]').innerHTML=({off:'閃光 關',on:'閃光 開',torch:'常亮'})[S.flash];q('[data-a=flash]').classList.toggle('on',S.flash!=='off');
    el.querySelectorAll('.md button').forEach(b=>b.classList.toggle('on',b.dataset.m===S.mode));q('.shut').classList.toggle('v',S.mode==='video');
    drawFields();
  }
  /* ---- 浮水印預覽 ---- */
  function drawWM(){const g=o1.getContext('2d');g.clearRect(0,0,o1.width,o1.height);const f=G.fieldsNow();if(opt.grp){f.cat='缺失';f.stage=opt.stage||'改善後'}
    S.wmRect=G.drawWM(g,o1.width,o1.height,f,G.shotTime(),G.S.wm);const u=Math.min(o1.width,o1.height)/100*(G.S.wm.size||1);S.m=2.2*u}
  const wmTimer=setInterval(drawWM,15000);
  const onF=()=>{if(CAM){drawWM();drawFields()}};G.on('fields',onF);G.on('logo',onF);
  /* ---- 欄位列 ---- */
  function drawFields(){const fs=q('.fs');let tw=q('.tmw');if(G.S.F.tm){if(!tw){tw=document.createElement('div');tw.className='ban tmw';tw.style.top=(opt.grp?84:44)+'px';tw.style.background='rgba(180,90,0,.92)';q('.stage').appendChild(tw)}tw.textContent='⚠ 用指定時間：'+G.tmText(G.S.F.tm).replace('指定 ','')}else tw?.remove();fs.innerHTML=G.fieldKeys().map(([k,l])=>{const v=G.fieldVal(k);return '<button type="button" data-k="'+k+'" class="'+(v?'':'emp')+'"><b>'+esc(l)+'</b><span>'+esc(v||'點一下輸入')+'</span></button>'}).join('');
    fs.querySelectorAll('[data-k]').forEach(b=>b.onclick=async()=>{if(b.dataset.k==='loc'&&!G.S.F.loc){G.toast('定位中…');await G.autoLocate(true);return}await G.editField(b.dataset.k)})}
  /* ---- 縮放／鏡頭 ---- */
  function lensList(){const back=S.devices.filter(d=>!/front|前/i.test(d.label));const L=[];
    const uw=back.find(d=>/ultra ?wide|超廣角/i.test(d.label)),tele=back.find(d=>/tele|長焦|望遠/i.test(d.label)),main=back.find(d=>/^back camera$|後置相機$|後鏡頭$/i.test(d.label.trim()))||back.find(d=>!/ultra|tele|dual|triple|超廣角|長焦/i.test(d.label));
    return {uw,tele,main}}
  function drawZoom(){const z=q('.zm');const L=lensList(),btn=[];
    if(S.facing!=='user'){
      if(L.uw)btn.push(['0.5',()=>switchLens(L.uw.deviceId,'uw')]);else if(S.hwZoom&&S.caps.zoom.min<1)btn.push(['0.5',()=>setZoom(Math.max(.5,S.caps.zoom.min))]);
      btn.push(['1x',()=>S.lens==='uw'||S.lens==='tele'?switchLens(L.main?.deviceId,'main'):setZoom(1)]);
      if(L.tele)btn.push(['3x',()=>switchLens(L.tele.deviceId,'tele')]);else btn.push(['2x',()=>setZoom(2)]);
      btn.push(['5x',()=>setZoom(5)]);
    }else btn.push(['1x',()=>setZoom(1)],['2x',()=>setZoom(2)]);
    z.innerHTML=btn.map((b,i)=>'<button type="button" data-i="'+i+'">'+b[0]+'</button>').join('');
    z.querySelectorAll('button').forEach(b=>b.onclick=()=>btn[+b.dataset.i][1]());markZoom()}
  function markZoom(){const z=S.lens==='uw'?.5:S.lens==='tele'?3*S.zoom:S.zoom;q('.zm').querySelectorAll('button').forEach(b=>{const v=parseFloat(b.textContent);b.classList.toggle('on',Math.abs(v-z)<.01)});
    const on=q('.zm button.on');if(!on&&q('.zm button')){/* 顯示目前倍率 */}}
  async function switchLens(id,kind){if(!id)return setZoom(1);S.lens=kind;C.lens=kind;G.save();await start(id);markZoom()}
  function applyZoom(){const z=S.zoom;if(S.hwZoom){try{S.track.applyConstraints({advanced:[{zoom:G.clamp(z,S.caps.zoom.min,S.caps.zoom.max)}]})}catch(e){}video.style.transform=S.facing==='user'?'scaleX(-1)':''}
    else video.style.transform=(S.facing==='user'?'scaleX(-1) ':'')+'scale('+Math.max(1,z)+')'}
  function setZoom(z){if(!S.hwZoom)z=Math.max(1,z);else z=G.clamp(z,S.caps.zoom.min,S.caps.zoom.max);S.zoom=z;applyZoom();markZoom();drawHUD(true)}
  /* ---- 水平儀 ---- */
  const onOri=e=>{if(e.beta==null)return;const b=e.beta*Math.PI/180,gm=(e.gamma||0)*Math.PI/180;
    const gx=Math.cos(b)*Math.sin(gm),gy=-Math.sin(b),gz=-Math.cos(b)*Math.cos(gm);
    const a=(screen.orientation&&typeof screen.orientation.angle==='number')?screen.orientation.angle:(window.orientation||0);
    let roll=Math.atan2(gx,-gy)*180/Math.PI+a;roll=((roll+540)%360)-180;S.roll=roll;
    S.flat=Math.abs(gz)>.85?{x:gx,y:gy,a}:null};
  window.addEventListener('deviceorientation',onOri);
  /* ---- 上層 HUD：格線、水平線、對焦框 ---- */
  let raf=0,focus=null,zoomTxt=0;
  function drawHUD(){const g=o2.getContext('2d'),W=o2.width,H=o2.height;g.clearRect(0,0,W,H);
    if(C.grid){g.strokeStyle='rgba(255,255,255,.45)';g.lineWidth=1;g.beginPath();for(let i=1;i<3;i++){g.moveTo(W*i/3,0);g.lineTo(W*i/3,H);g.moveTo(0,H*i/3);g.lineTo(W,H*i/3)}g.stroke()}
    if(C.level){const k=Math.min(W,H);
      if(S.flat){/* 平放：氣泡 */let x=S.flat.x,y=S.flat.y;const an=-(S.flat.a||0)*Math.PI/180,rx=x*Math.cos(an)-y*Math.sin(an),ry=x*Math.sin(an)+y*Math.cos(an);
        const ok=Math.hypot(rx,ry)<.02,R=k*.12;g.strokeStyle=ok?'#3ddc84':'rgba(255,255,255,.9)';g.lineWidth=3;g.beginPath();g.arc(W/2,H/2,R,0,7);g.stroke();
        g.fillStyle=ok?'#3ddc84':'rgba(242,183,5,.95)';g.beginPath();g.arc(W/2-rx*R*4,H/2+ry*R*4,k*.03,0,7);g.fill();
        const deg=Math.round(Math.asin(Math.min(1,Math.hypot(rx,ry)))*180/Math.PI);lvEl.textContent='平放 '+deg+'°';lvEl.classList.toggle('ok',ok)}
      else{const r=S.roll,ok=Math.abs(r)<1,L=k*.36;g.save();g.translate(W/2,H/2);
        g.strokeStyle='rgba(255,255,255,.55)';g.lineWidth=2;g.beginPath();g.moveTo(-L-k*.06,0);g.lineTo(-L,0);g.moveTo(L,0);g.lineTo(L+k*.06,0);g.stroke();
        g.rotate(-r*Math.PI/180);g.strokeStyle=ok?'#3ddc84':'#f2b705';g.lineWidth=ok?4:3;g.beginPath();g.moveTo(-L,0);g.lineTo(-k*.05,0);g.moveTo(k*.05,0);g.lineTo(L,0);g.stroke();g.restore();
        lvEl.textContent=(ok?'水平 ':'')+(Math.abs(r)<.5?0:Math.round(r*10)/10)+'°';lvEl.classList.toggle('ok',ok)}}
    if(focus&&Date.now()-focus.t<1200){g.strokeStyle='#f2b705';g.lineWidth=2;const s=Math.min(W,H)*.14;g.strokeRect(focus.x-s/2,focus.y-s/2,s,s)}
    if(Date.now()-zoomTxt<1200||(S.zoom!==1&&!q('.zm button.on'))){g.font='900 '+Math.min(W,H)*.05+'px '+G.FONT;g.fillStyle='#fff';g.textAlign='center';g.fillText((S.lens==='uw'?.5:S.lens==='tele'?3*S.zoom:S.zoom).toFixed(1)+'x',W/2,H*.18)}
    if(S.rec){q('.rect').textContent='● '+fmtDur((Date.now()-S.rec.t0)/1000)}}
  const loop=()=>{drawHUD();raf=requestAnimationFrame(loop)};loop();

  /* ---- 觸控：拖曳浮水印、點擊對焦、兩指縮放 ---- */
  const P=new Map();let drag=null,pinch=null;
  o2.addEventListener('pointerdown',e=>{o2.setPointerCapture(e.pointerId);const r=o2.getBoundingClientRect(),sx=o2.width/r.width,x=(e.clientX-r.left)*sx,y=(e.clientY-r.top)*sx;P.set(e.pointerId,{x,y});
    if(P.size===2){const [a,b]=[...P.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y),z:S.zoom};drag=null;return}
    const R=S.wmRect;if(R&&x>=R.x&&x<=R.x+R.w&&y>=R.y&&y<=R.y+R.h)drag={x0:x,y0:y,wx:G.S.wm.x??0,wy:G.S.wm.y??1,R,moved:false};else drag={tap:true,x,y,moved:false}});
  o2.addEventListener('pointermove',e=>{if(!P.has(e.pointerId))return;const r=o2.getBoundingClientRect(),sx=o2.width/r.width,x=(e.clientX-r.left)*sx,y=(e.clientY-r.top)*sx;P.set(e.pointerId,{x,y});
    if(pinch&&P.size===2){const [a,b]=[...P.values()];const z=pinch.z*Math.hypot(a.x-b.x,a.y-b.y)/pinch.d;S.zoom=S.hwZoom?G.clamp(z,S.caps.zoom.min,S.caps.zoom.max):G.clamp(z,1,8);S.lens=S.lens==='uw'||S.lens==='tele'?S.lens:'';zoomTxt=Date.now();applyZoom();markZoom();return}
    if(!drag)return;const dx=x-(drag.x0??drag.x),dy=y-(drag.y0??drag.y);if(Math.hypot(dx,dy)>8)drag.moved=true;
    if(drag.R&&drag.moved){const W=o2.width,H=o2.height,fw=Math.max(1,W-2*S.m-drag.R.w),fh=Math.max(1,H-2*S.m-drag.R.h);
      G.S.wm.x=G.clamp(drag.wx+dx/fw,0,1);G.S.wm.y=G.S.wm.tpl==='bar'?(y<H/2?0:1):G.clamp(drag.wy+dy/fh,0,1);drawWM()}});
  const up=e=>{P.delete(e.pointerId);if(P.size<2)pinch=null;if(!drag)return;const d=drag;drag=null;
    if(d.R){if(d.moved){/* 吸附到角落附近 */const W=G.S.wm;['x','y'].forEach(k=>{if(W[k]<.04)W[k]=0;if(W[k]>.96)W[k]=1});G.save();drawWM()}else G.editAll()}
    else if(!d.moved&&d.tap){focus={x:d.x,y:d.y,t:Date.now()};doFocus(d.x/o2.width,d.y/o2.height)}};
  o2.addEventListener('pointerup',up);o2.addEventListener('pointercancel',up);
  async function doFocus(x,y){const c=S.caps;if(!S.track)return;try{const adv={};if(c.focusMode&&c.focusMode.includes('single-shot'))adv.focusMode='single-shot';else if(c.focusMode&&c.focusMode.includes('continuous'))adv.focusMode='continuous';
    if('pointsOfInterest' in (S.track.getSettings?S.track.getSettings():{})||c.pointsOfInterest)adv.pointsOfInterest=[{x,y}];if(c.exposureMode&&c.exposureMode.includes('continuous'))adv.exposureMode='continuous';
    if(Object.keys(adv).length)await S.track.applyConstraints({advanced:[adv]})}catch(e){}}

  /* ---- 拍照 ---- */
  async function setTorch(on){if(!S.caps.torch||!S.track)return;try{await S.track.applyConstraints({advanced:[{torch:on}]});S.torch=on}catch(e){}}
  function click(){if(!C.sound)return;try{const a=new (window.AudioContext||window.webkitAudioContext)(),o=a.createOscillator(),g=a.createGain();o.type='square';o.frequency.value=1800;g.gain.setValueAtTime(.08,a.currentTime);g.gain.exponentialRampToValueAtTime(.001,a.currentTime+.06);o.connect(g);g.connect(a.destination);o.start();o.stop(a.currentTime+.07);setTimeout(()=>a.close(),200)}catch(e){}}
  function grabFrame(maxSide){const VW=video.videoWidth,VH=video.videoHeight;if(!VW)return null;const r=rv(C.ratio||'4:3');
    let cw=VW,ch=VW/r;if(ch>VH){ch=VH;cw=VH*r}const z=S.hwZoom?1:Math.max(1,S.zoom);cw/=z;ch/=z;const sx=(VW-cw)/2,sy=(VH-ch)/2;
    const s=Math.min(1,maxSide/Math.max(cw,ch)),c=document.createElement('canvas');c.width=Math.round(cw*s);c.height=Math.round(ch*s);const g=c.getContext('2d');
    if(S.facing==='user'){g.translate(c.width,0);g.scale(-1,1)}g.drawImage(video,sx,sy,cw,ch,0,0,c.width,c.height);return c}
  let saving=Promise.resolve(),taking=false,closing=false;
  function showSaved(n,p){S.count+=n;const lastEl=q('.last');lastEl.innerHTML='<i>'+S.count+'</i>';
    if(!p)return;S.last=p;lastEl.style.backgroundImage='';
    G.thumb(p).then(url=>{if(S.last===p)lastEl.style.backgroundImage='url('+url+')'}).catch(()=>{})}
  function impPhone(){G.fromPhone(n=>{if(n&&!closing)showSaved(n,G.lastImported)})}
  async function shoot(){if(!S.track||closing||taking)return;
    taking=true;
    try{
      const flashNow=S.flash==='on'&&S.caps.torch&&!S.torch;let c;
      const [max,qq]=G.QUAL[C.quality]||G.QUAL.std;
      try{if(flashNow){await setTorch(true);await G.sleep(350)}
        if(!closing)c=grabFrame(max)
      }finally{if(flashNow)void setTorch(false)}
      if(!c)return;
      click();const fl=q('.flash');fl.classList.add('go');requestAnimationFrame(()=>requestAnimationFrame(()=>fl.classList.remove('go')));
      const t=G.shotTime(),extra={fields:G.fieldsNow(),wm:JSON.parse(JSON.stringify(G.S.wm)),grp:opt.grp,
        f:opt.grp?{cat:'缺失',stage:opt.stage||'改善後'}:{}};
      if(S.count===0)G.remember(extra.fields);
      saving=saving.then(async()=>{try{const b=await G.canvasBlob(c,qq);const p=await G.newPhoto(b,c.width,c.height,t,extra);showSaved(1,p);return true}
        catch(e){G.toast(e?.name==='QuotaExceededError'?'照片未儲存：空間不足，請先匯出舊照片':'照片未儲存：'+(e?.message||'請再試一次'));return false}});
      if(opt.once&&await saving)await close()
    }finally{taking=false}}
  /* ---- 錄影（含浮水印） ---- */
  async function recStart(){if(!S.track)return;const mime=(G.video&&G.video.pickMime)?G.video.pickMime():(['video/mp4','video/webm;codecs=vp9,opus','video/webm'].find(m=>window.MediaRecorder&&MediaRecorder.isTypeSupported(m))||'');
    if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream){G.toast('這支手機的瀏覽器不支援錄影加浮水印');return}
    let aud=null;try{aud=await navigator.mediaDevices.getUserMedia({audio:true})}catch(e){G.toast('沒有麥克風權限，錄影不會有聲音')}
    const VW=video.videoWidth,VH=video.videoHeight,r=rv(C.ratio||'4:3');let cw=VW,ch=VW/r;if(ch>VH){ch=VH;cw=VH*r}const s=Math.min(1,1280/Math.max(cw,ch));
    const cv=document.createElement('canvas');cv.width=Math.round(cw*s)&~1;cv.height=Math.round(ch*s)&~1;const g=cv.getContext('2d');
    const f=G.fieldsNow(),t0=Date.now(),wm=JSON.parse(JSON.stringify(G.S.wm));let alive=true;
    const draw=()=>{if(!alive)return;const z=S.hwZoom?1:Math.max(1,S.zoom),w=cw/z,h=ch/z;g.save();if(S.facing==='user'){g.translate(cv.width,0);g.scale(-1,1)}g.drawImage(video,(VW-w)/2,(VH-h)/2,w,h,0,0,cv.width,cv.height);g.restore();G.drawWM(g,cv.width,cv.height,f,G.shotTime(),wm);requestAnimationFrame(draw)};draw();
    const ms=cv.captureStream(30);if(aud)aud.getAudioTracks().forEach(tk=>ms.addTrack(tk));
    let mr;try{mr=mime?new MediaRecorder(ms,{mimeType:mime,videoBitsPerSecond:4e6}):new MediaRecorder(ms)}catch(e){mr=new MediaRecorder(ms)}
    const chunks=[];mr.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data)};
    S.rec={mr,t0,stop:async()=>{alive=false;await new Promise(res=>{mr.onstop=res;mr.stop()});aud&&aud.getTracks().forEach(tk=>tk.stop());
      const type=mr.mimeType||mime||'video/webm',blob=new Blob(chunks,{type}),rec={id:G.uid(),t:G.shotTime(t0),pid:f.pid,blob,mime:type,dur:(Date.now()-t0)/1000,f,wm,name:'錄影 '+G.fDT(G.shotTime(t0))};
      try{if(G.video&&G.video.makeThumb){const m=await G.video.makeThumb(blob);rec.thumb=m.thumb;rec.dur=m.dur||rec.dur}else rec.thumb=await G.canvasBlob(cv,.8)}catch(e){}
      try{if(G.video&&G.video.save)await G.video.save(rec);else await G.db.put('v',rec);G.toast('影片已存（'+fmtDur(rec.dur)+'）')}catch(e){G.toast('影片存檔失敗：'+e.message)}}};
    mr.start(1000);q('.rect').classList.add('on');q('.shut').classList.add('rec')}
  async function recStop(){if(!S.rec)return;const r=S.rec;S.rec=null;q('.rect').classList.remove('on');q('.shut').classList.remove('rec');G.busy('影片存檔中…');try{await r.stop()}finally{G.busy(false)}}

  /* ---- 按鈕 ---- */
  el.addEventListener('click',async e=>{const b=e.target.closest('[data-a],[data-m]');if(!b)return;const a=b.dataset.a;
    if(b.dataset.m){if(S.rec)return;S.mode=b.dataset.m;layout();return}
    if(a==='close')return close();
    if(a==='shut'){if(S.mode==='video'){S.rec?recStop():recStart()}else shoot();return}
    if(a==='ratio'){const r=await G.pick('照片比例',RATIOS.map(x=>[x,x+({'4:3':'（橫）','3:4':'（直，一般）','1:1':'（正方形）','16:9':'（寬螢幕）','9:16':'（直長）'})[x]]),C.ratio);if(r){C.ratio=r;G.save();layout()}return}
    if(a==='grid'){C.grid=C.grid?0:1;G.save();layout();return}
    if(a==='level'){C.level=C.level?0:1;G.save();layout();return}
    if(a==='flash'){S.flash={off:'on',on:'torch',torch:'off'}[S.flash];C.flash=S.flash;G.save();await setTorch(S.flash==='torch');layout();return}
    if(a==='flip'){S.facing=S.facing==='user'?'environment':'user';C.facing=S.facing;S.lens='';G.save();await start();return}
    if(a==='wm'){const t=await G.pick('浮水印樣式',[...G.TPLS.map(([k,l])=>[k,l]),['_set','更多設定（欄位、大小、字型…）']],G.S.wm.tpl);if(t==='_set'){G.wmSettings&&G.wmSettings()}else if(t){G.S.wm.tpl=t;G.save();drawWM()}return}
    if(a==='more'){const v=await G.pick('更多',[['proj','切換案場（'+(G.cur()?.name||'')+'）'],['quality','畫質：'+({high:'高畫質',std:'標準',save:'省空間'})[C.quality]],['hand','橫拍按鈕在：'+(C.hand==='l'?'左手邊':'右手邊')],['sound','快門聲：'+(C.sound?'開':'關')],['loc','重新定位'],['import','從手機相簿加入照片']]);
      if(v==='proj'){await G.switchProject()}
      else if(v==='quality'){const qv=await G.pick('畫質',[['high','高畫質（檔案大）'],['std','標準（建議）'],['save','省空間']],C.quality);if(qv){C.quality=qv;G.save()}}
      else if(v==='hand'){C.hand=C.hand==='l'?'r':'l';G.save();layout()}
      else if(v==='sound'){C.sound=C.sound?0:1;G.save()}
      else if(v==='loc'){G.toast('定位中…');G.autoLocate(true)}
      else if(v==='import'){impPhone()}
      return}
    if(a==='imp')return impPhone();
    if(a==='last'){if(!S.last)return;await saving;G.album&&G.album.view&&G.album.view(S.last.id)}});
  /* 電腦鍵盤：空白鍵拍照 */
  const onKey=e=>{if(e.code==='Space'||e.key==='Enter'){if(document.querySelector('.ov'))return;e.preventDefault();q('.shut').click()}else if(e.key==='Escape'&&!document.querySelector('.ov'))close()};
  document.addEventListener('keydown',onKey);
  const onRs=()=>setTimeout(layout,250);window.addEventListener('resize',onRs);
  const onVis=()=>{if(document.hidden){if(S.rec)recStop();stopStream()}else if(CAM&&!S.stream)start(C.lens&&S.deviceId?S.deviceId:undefined)};document.addEventListener('visibilitychange',onVis);

  async function close(){if(closing)return;closing=true;if(S.rec)await recStop();await saving;cancelAnimationFrame(raf);clearInterval(wmTimer);stopStream();window.removeEventListener('deviceorientation',onOri);
    document.removeEventListener('keydown',onKey);window.removeEventListener('resize',onRs);document.removeEventListener('visibilitychange',onVis);
    G.off('fields',onF);G.off('logo',onF);el.remove();if(!document.querySelector('.fpage'))document.body.style.overflow='';CAM=null;G.save();G.emit('camclose',{count:S.count});opt.onClose&&opt.onClose(S.count)}
  CAM.close=close;

  layout();
  /* 記住的鏡頭 */
  await start();
  if(C.lens==='uw'||C.lens==='tele'){const L=lensList(),d=C.lens==='uw'?L.uw:L.tele;if(d){S.lens=C.lens;await start(d.deviceId);markZoom()}}
  G.autoLocate();
}
const fmtDur=s=>{s=Math.round(s);return G.pad(Math.floor(s/60))+':'+G.pad(s%60)};

/* 不能開相機時：用系統相機 */
function pickFiles(cb,capture){const i=document.createElement('input');i.type='file';i.accept='image/*';if(capture)i.capture='environment';else i.multiple=true;i.onchange=()=>{cb([...i.files])};i.click()}
G.pickFiles=pickFiles;
function fallbackShot(){pickFiles(async fs=>{await G.importPhotos(fs);G.refresh()},true)}

/* ---------- 切換案場 ---------- */
G.switchProject=async()=>{const items=G.S.projects.map(p=>[p.id,p.name+(G.S.companies.length>1?'（'+(G.comp(p.cid)?.name||'')+'）':'')]);items.push(['_new','＋ 新增案場']);
  const v=await G.pick('切換案場',items,G.S.active);if(!v)return;
  if(v==='_new'){const n=await G.input('新案場名稱',{clear:false});if(!n)return;if(G.S.projects.some(p=>p.name===n)&&!await G.ask('已經有同名的案場，還要新增嗎？','新增'))return;
    const p={id:G.uid(),name:n,address:'',cid:G.cur()?.cid||G.S.companies[0].id,created:Date.now()};G.S.projects.push(p);G.S.active=p.id}
  else G.S.active=v;G.save();G.emit('project');G.toast('目前案場：'+G.cur().name)};

/* =====================================================================
   「拍照」首頁
   ===================================================================== */
let sample=null;
async function sampleImg(){if(sample)return sample;const c=document.createElement('canvas');c.width=1600;c.height=1200;const g=c.getContext('2d');const gr=g.createLinearGradient(0,0,0,1200);gr.addColorStop(0,'#a9aaa6');gr.addColorStop(1,'#7f817e');g.fillStyle=gr;g.fillRect(0,0,1600,1200);
  [[0,380,1600,70,'#7a8c99'],[0,620,1600,50,'#c9a24a'],[0,820,1600,40,'#6f7a6f']].forEach(r=>{g.fillStyle=r[4];g.fillRect(r[0],r[1],r[2],r[3])});g.fillStyle='#3d4448';[300,900].forEach(x=>g.fillRect(x,360,40,120));sample=c;return c}
G.page('home',async el=>{
  const P=G.cur(),ph=(await G.photos()).filter(p=>p.pid===G.S.active);
  const open=ph.filter(p=>p.f.cat==='缺失'&&p.grp).reduce((m,p)=>{(m[p.grp]=m[p.grp]||[]).push(p);return m},{});
  const todo=Object.values(open).filter(a=>!a.some(p=>p.f.stage==='改善後')).map(a=>a.sort((x,y)=>x.t-y.t)[0]);
  el.innerHTML=`<div class="hm">
    <button class="btn pri full big" id="hOpen">${IC.cam}開相機拍照</button>
    <div class="g3" style="margin:10px 0 14px">
      <button class="tile" id="hVid">${IC.video}錄影</button>
      <button class="tile" id="hImp">${IC.img}手機相簿<small>選手機照片</small></button>
      <button class="tile" id="hScan">${IC.scan}掃描文件</button>
    </div>
    <div class="card">
      <div class="row sb" style="margin-bottom:10px"><h3 style="margin:0">浮水印資料</h3><button class="chip" id="hProj">${esc(P?.name||'')} ▾</button></div>
      <div class="pv"><canvas id="hPv"></canvas><span class="tag">浮水印預覽（可在相機畫面拖曳位置）</span></div>
      <div class="chips" id="hTpl" style="margin-bottom:12px"></div>
      <div class="fl" id="hFl"></div>
      <p class="hint">連拍同一個地方：資料填一次就好，每張都會帶入。相機畫面上也可以直接點來改。</p>
    </div>
    ${todo.length?'<h3>待改善缺失（'+todo.length+'）</h3><div class="list" id="hTodo">'+todo.slice(0,8).map(p=>'<button class="item df" data-g="'+p.grp+'"><img data-id="'+p.id+'" style="width:56px;height:56px;border-radius:8px;object-fit:cover;flex:none" alt=""><div><div class="t">'+esc([p.f.building,p.f.area].filter(Boolean).join(' ')||'缺失')+'</div><div class="s">'+esc(p.f.work||p.f.note||'')+'・'+G.fDate(p.t)+'</div></div><span class="r badge">拍改善後</span></button>').join('')+'</div>':''}
    ${ph.length?'<div class="row sb" style="margin:16px 0 8px"><h3 style="margin:0">最近拍的</h3><button class="chip" id="hAll">看全部 '+ph.length+' 張</button></div><div class="strip" id="hStrip"></div>':''}
  </div>`;
  const $=s=>el.querySelector(s);
  $('#hOpen').onclick=()=>G.cam.open({onClose:()=>G.tab==='home'&&G.refresh()});
  $('#hVid').onclick=()=>G.cam.open({mode:'video'});
  $('#hImp').onclick=()=>G.fromPhone();
  $('#hScan').onclick=()=>G.scan?G.scan.open():G.toast('掃描功能載入中');
  $('#hProj').onclick=async()=>{await G.switchProject();G.refresh()};
  if($('#hAll'))$('#hAll').onclick=()=>G.go('album');
  const tpl=()=>{$('#hTpl').innerHTML=G.TPLS.map(([k,l])=>'<button class="chip'+(G.S.wm.tpl===k?' on':'')+'" data-t="'+k+'">'+l+'</button>').join('')+'<button class="chip" data-t="_set">更多設定</button>';
    $('#hTpl').querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{if(b.dataset.t==='_set')return G.wmSettings&&G.wmSettings();G.S.wm.tpl=b.dataset.t;G.save();tpl();pv()})};
  const fl=()=>{$('#hFl').innerHTML=G.fieldKeys().map(([k,l])=>{const v=G.fieldVal(k);return '<button type="button" data-k="'+k+'" class="'+(v?'':'emp')+'"><b>'+esc(l)+'</b><span>'+esc(v||'點一下輸入')+'</span></button>'}).join('');
    $('#hFl').querySelectorAll('[data-k]').forEach(b=>b.onclick=async()=>{if(b.dataset.k==='loc'&&!G.S.F.loc){G.toast('定位中…');await G.autoLocate(true);return}await G.editField(b.dataset.k)})};
  let pvT=0;const pv=async()=>{const c=$('#hPv');if(!c)return;const last=ph[0];const im=last?await G.imgOf(last):await sampleImg();G.paint(c,im,{f:G.fieldsNow(),t:G.shotTime(),marks:[],wm:G.S.wm,crop:last?.crop,rot:last?.rot},1200)};
  tpl();fl();pv();
  const onF=()=>{if(!document.body.contains(el)||G.tab!=='home')return;fl();clearTimeout(pvT);pvT=setTimeout(pv,120)};
  if(!el._bound){el._bound=1;G.on('fields',()=>el._onF&&el._onF());G.on('logo',()=>el._onF&&el._onF());G.on('project',()=>G.tab==='home'&&G.refresh());G.on('wm',()=>el._onF&&el._onF())}
  el._onF=onF;
  if(todo.length){$('#hTodo').querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{const p=todo.find(x=>x.grp===b.dataset.g);G.cam.open({grp:p.grp,stage:'改善後',label:[p.f.area,p.f.work||p.f.note].filter(Boolean).join(' '),onClose:()=>G.tab==='home'&&G.refresh()})});
    for(const img of $('#hTodo').querySelectorAll('img[data-id]'))img.src=await G.thumb(ph.find(p=>p.id===img.dataset.id))}
  if(ph.length){const s=$('#hStrip');s.innerHTML=ph.slice(0,15).map(p=>'<img data-id="'+p.id+'" alt="">').join('');s.querySelectorAll('img').forEach(i=>i.onclick=()=>G.album&&G.album.view(i.dataset.id));
    for(const i of s.querySelectorAll('img'))i.src=await G.thumb(ph.find(p=>p.id===i.dataset.id))}
});
})();
