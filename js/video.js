/* 工地相機 V2：影片管理
   G.video.renderList(el)     → 影片清單（依日期分組）＋匯入影片
   G.video.open(id)           → 播放頁（分享、下載、改名、移案場、刪除）
   G.video.pickMime()         → 這支手機最好的錄影格式（'' 表示不能錄）
   G.video.makeThumb(blob)    → Promise<{thumb:Blob|null,dur,w,h}>
   G.video.save(rec)          → 存進 store 'v'（會觸發 data:v）
   資料：store 'v' {id,t,pid,blob,mime,dur,thumb,f,wm,name,w,h}                    */
'use strict';
(()=>{
const G=window.G;
const MAXV=1280;
/* 等某個事件，逾時回傳 false */
const once=(el,ev,ms)=>new Promise(r=>{let t;const h=()=>{clearTimeout(t);el.removeEventListener(ev,h);r(true)};el.addEventListener(ev,h);t=setTimeout(()=>{el.removeEventListener(ev,h);r(false)},ms)});
const fmtDur=s=>{s=Math.max(0,Math.round(s||0));const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return (h?h+':'+G.pad(m):m)+':'+G.pad(x)};
const extOf=(mime,name)=>{mime=String(mime||'').toLowerCase();
  if(mime.includes('webm'))return 'webm';if(mime.includes('quicktime'))return 'mov';if(mime.includes('mp4'))return 'mp4';
  const m=/\.(mp4|webm|mov|m4v|3gp|mkv)$/i.exec(name||'');return m?m[1].toLowerCase():'mp4'};
const mimeOf=name=>({mov:'video/quicktime',webm:'video/webm',mkv:'video/x-matroska','3gp':'video/3gpp'})[extOf('',name)]||'video/mp4';
const even=n=>Math.max(2,Math.round(n/2)*2);

G.css(`
.vd-day{font-weight:900;font-size:17px;margin:16px 0 8px;display:flex;align-items:center;gap:8px}
.vd-day small{font-weight:500;color:var(--sub);font-size:14px}
.vd-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.vd-t{display:block;border:none;padding:0;background:none;text-align:left;cursor:pointer;color:inherit}
.vd-t .im{position:relative;aspect-ratio:16/10;border-radius:12px;overflow:hidden;background:var(--bar)}
.vd-t .im img{width:100%;height:100%;object-fit:cover;display:block}
.vd-t .im .pl{position:absolute;inset:0;display:grid;place-items:center;color:#fff}
.vd-t .im .pl svg{width:44px;height:44px;filter:drop-shadow(0 1px 4px rgba(0,0,0,.6))}
.vd-t .du{position:absolute;right:6px;bottom:6px;background:rgba(0,0,0,.72);color:#fff;border-radius:8px;padding:1px 8px;font-size:14px;font-weight:700}
.vd-t .wmk{position:absolute;left:6px;top:6px}
.vd-t .nm{font-size:15px;font-weight:700;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vd-t .sb{font-size:13px;color:var(--sub)}
.vd-player{width:100%;max-height:62vh;background:#000;border-radius:12px;display:block}
.vd-prog{height:16px;border-radius:999px;background:var(--line);overflow:hidden;margin:12px 0 6px}
.vd-prog i{display:block;height:100%;width:0;background:var(--acc);transition:width .3s}
.vd-pv{display:block;width:100%;max-height:40vh;object-fit:contain;background:#000;border-radius:10px}
.vd-pct{font-size:28px;font-weight:900;text-align:center}
`);

G.video={};
/* 錄影格式：mp4 優先（iPhone、LINE 都好播） */
G.video.pickMime=()=>{
  if(!window.MediaRecorder||!MediaRecorder.isTypeSupported)return '';
  for(const m of ['video/mp4;codecs=avc1','video/mp4','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'])
    try{if(MediaRecorder.isTypeSupported(m))return m}catch(e){}
  return ''};
G.video.canBurn=()=>!!(G.video.pickMime()&&window.HTMLCanvasElement&&HTMLCanvasElement.prototype.captureStream);
G.video.ext=(rec)=>extOf(rec.mime||(rec.blob&&rec.blob.type),rec.name);
G.video.fileName=rec=>G.safeName(rec.name||('影片_'+G.fDate(rec.t).replace(/\//g,'')+'_'+G.fTime(rec.t).replace(':','')))+'.'+G.video.ext(rec);
G.video.fmtDur=fmtDur;

/* 縮圖＋長度。MediaRecorder 錄的 webm 常常沒有長度（Infinity），要先跳到最後才知道 */
G.video.makeThumb=blob=>new Promise(resolve=>{
  const v=document.createElement('video'),url=URL.createObjectURL(blob);let done=false,dur=0;
  const fin=thumb=>{if(done)return;done=true;clearTimeout(to);const w=v.videoWidth||0,h=v.videoHeight||0;
    try{v.removeAttribute('src');v.load()}catch(e){}URL.revokeObjectURL(url);resolve({thumb,dur:dur||0,w,h})};
  const to=setTimeout(()=>fin(null),15000);
  v.muted=true;v.playsInline=true;v.setAttribute('playsinline','');v.preload='auto';
  v.onerror=()=>fin(null);
  v.addEventListener('loadedmetadata',async()=>{
    try{
      dur=v.duration;
      if(!isFinite(dur)){v.currentTime=1e7;await once(v,'durationchange',4000);dur=isFinite(v.duration)?v.duration:0}
      const at=dur>0?Math.min(.5,dur/2):0;
      v.currentTime=at;let ok=await once(v,'seeked',5000);
      if(!ok||v.readyState<2){/* iPhone 有時不解碼，播一下再停 */try{await v.play();await G.sleep(150);v.pause()}catch(e){}}
      if(!v.videoWidth)return fin(null);
      const s=Math.min(1,480/Math.max(v.videoWidth,v.videoHeight)),c=document.createElement('canvas');
      c.width=Math.round(v.videoWidth*s);c.height=Math.round(v.videoHeight*s);c.getContext('2d').drawImage(v,0,0,c.width,c.height);
      fin(await G.canvasBlob(c,.75));
    }catch(e){fin(null)}},{once:true});
  v.src=url;
});

G.video.save=async rec=>{
  rec.id=rec.id||G.uid();rec.t=rec.t||Date.now();rec.pid=rec.pid||G.S.active;
  rec.mime=rec.mime||(rec.blob&&rec.blob.type)||'video/mp4';
  if(!rec.name)rec.name='影片 '+G.fDT(rec.t);
  await G.db.put('v',rec);G.emit('video:saved',rec);return rec};

/* ================= 燒浮水印 =================
   畫面：進度視窗（要按「開始」，這樣手機才允許帶聲音播放）
   回傳 {blob,mime,dur,w,h,thumb,noAudio} 或 null（取消／失敗）                */
function burn(file,f,t,wm,title){return new Promise(async resolve=>{
  const mime=G.video.pickMime(),url=URL.createObjectURL(file);
  const v=document.createElement('video');v.playsInline=true;v.setAttribute('playsinline','');v.preload='auto';
  v.style.cssText='position:fixed;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none';document.body.appendChild(v);
  let ac=null,stream=null,rec=null,ended=false,cancelled=false,thumb=null,started=false;
  const o=G.sheet('<h3>'+G.esc(title)+'</h3><div class="vd-body"><p class="hint">讀取影片中…</p></div>',{modal:true});
  const B=o.querySelector('.vd-body');
  const cleanup=()=>{ended=true;try{stream&&stream.getTracks().forEach(x=>x.stop())}catch(e){}try{ac&&ac.close()}catch(e){}
    try{v.pause();v.removeAttribute('src');v.load()}catch(e){}v.remove();URL.revokeObjectURL(url);o.remove()};
  const fail=msg=>{cleanup();if(msg)G.toast(msg);resolve(null)};
  v.onerror=()=>{if(!started)fail('這段影片打不開，只存原檔')};
  v.src=url;
  if(!await once(v,'loadedmetadata',20000)||!v.videoWidth)return fail('這段影片讀不到畫面，只存原檔');
  if(v.readyState<2)await once(v,'loadeddata',8000);
  const s=Math.min(1,MAXV/Math.max(v.videoWidth,v.videoHeight)),W=even(v.videoWidth*s),H=even(v.videoHeight*s);
  const c=document.createElement('canvas');c.width=W;c.height=H;c.className='vd-pv';const g=c.getContext('2d');
  const draw=()=>{g.drawImage(v,0,0,W,H);G.drawWM(g,W,H,f,t,wm)};
  /* 公司 LOGO 先載好 */
  if(f.logo){G.logoImg(f.logo);for(let i=0;i<20&&!G.logoImg(f.logo);i++)await G.sleep(100)}
  draw();
  const dur=isFinite(v.duration)?v.duration:0;
  B.innerHTML='<canvas></canvas><div class="vd-prog"><i></i></div><div class="vd-pct">準備好了</div>'+
    '<p class="hint">影片要從頭播一遍來加浮水印，需要的時間跟影片一樣長'+(dur?'（約 '+fmtDur(dur)+'）':'')+'。處理時請<b>不要關掉畫面或切到別的 App</b>。</p>'+
    '<div class="g2" style="margin-top:14px"><button class="btn line" data-a="no" type="button">取消</button><button class="btn pri" data-a="go" type="button">開始</button></div>';
  B.querySelector('canvas').replaceWith(c);
  const bar=B.querySelector('.vd-prog i'),pct=B.querySelector('.vd-pct'),goB=B.querySelector('[data-a=go]'),noB=B.querySelector('[data-a=no]');
  let finish=null;
  noB.onclick=()=>{if(!started)return fail('');cancelled=true;finish&&finish()};
  goB.onclick=()=>{/* 這裡一定要同步呼叫 play()／resume()，手機才會讓聲音出來 */
    if(started)return;started=true;goB.disabled=true;noB.textContent='停止';
    const tracks=[...c.captureStream(30).getVideoTracks()];let noAudio=false;
    try{const AC=window.AudioContext||window.webkitAudioContext;ac=new AC();const sn=ac.createMediaElementSource(v),dest=ac.createMediaStreamDestination();
      sn.connect(dest);/* 不接到喇叭，處理時不會吵 */tracks.push(...dest.stream.getAudioTracks());ac.resume&&ac.resume().catch(()=>{})}
    catch(e){ac=null;noAudio=true;v.muted=true}
    stream=new MediaStream(tracks);
    try{rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:W*H>500000?5000000:2500000,audioBitsPerSecond:128000})}
    catch(e){try{rec=new MediaRecorder(stream)}catch(e2){return fail('這支手機不能錄影片，只存原檔')}}
    const chunks=[];rec.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data)};
    const stopped=new Promise(r=>rec.onstop=r);
    const thumbAt=dur>0?Math.min(.5,dur/2):0;
    const loop=()=>{if(ended)return;draw();
      const p=dur?G.clamp(v.currentTime/dur,0,1):0;bar.style.width=(p*100).toFixed(1)+'%';pct.textContent=Math.floor(p*100)+'%';
      if(!thumb&&v.currentTime>=thumbAt){thumb='…';const tc=document.createElement('canvas'),k=Math.min(1,480/Math.max(W,H));tc.width=Math.round(W*k);tc.height=Math.round(H*k);
        tc.getContext('2d').drawImage(c,0,0,tc.width,tc.height);G.canvasBlob(tc,.75).then(b=>thumb=b).catch(()=>thumb=null)}
      next()};
    const next=()=>{if(ended)return;if(v.requestVideoFrameCallback)v.requestVideoFrameCallback(loop);else requestAnimationFrame(loop)};
    let fallbackTimer=0;
    finish=async()=>{if(ended)return;ended=true;clearInterval(fallbackTimer);try{v.pause()}catch(e){}
      if(!cancelled){draw();await G.sleep(150)}
      try{rec.state!=='inactive'&&rec.stop()}catch(e){}await Promise.race([stopped,G.sleep(4000)]);
      const outMime=(rec.mimeType||mime||'video/webm').split(';')[0];
      if(thumb==='…')await G.sleep(300);const th=thumb instanceof Blob?thumb:null;
      cleanup();
      if(cancelled||!chunks.length){if(!cancelled)G.toast('加浮水印失敗，只存原檔');return resolve(null)}
      resolve({blob:new Blob(chunks,{type:outMime}),mime:outMime,dur,w:W,h:H,thumb:th,noAudio})};
    v.onended=finish;
    v.onerror=()=>{G.toast('影片播放出錯');finish()};
    /* 背景時 requestAnimationFrame 會停，用計時器補畫 */
    fallbackTimer=setInterval(()=>{if(document.hidden&&!ended)draw()},100);
    rec.start(1000);
    v.currentTime=0;
    const p=v.play();
    if(p&&p.catch)p.catch(()=>{/* 不准帶聲音播放 → 靜音再試 */v.muted=true;noAudio=true;v.play().catch(()=>{G.toast('影片無法播放');cancelled=true;finish()})});
    next();
  };
})}

/* ================= 匯入 ================= */
function pickVideos(){return new Promise(res=>{const i=document.createElement('input');i.type='file';i.accept='video/*';i.multiple=true;i.style.display='none';document.body.appendChild(i);
  let done=false;const fin=v=>{if(done)return;done=true;i.remove();res(v)};i.onchange=()=>fin([...(i.files||[])]);i.addEventListener('cancel',()=>fin([]));i.click()})}

G.video.import=async(pf)=>{
  const files=await (pf||pickVideos());if(!files.length)return;
  const ans=await G.pick('要加浮水印嗎？',[['no','不加，直接存起來'],['yes','加浮水印（原檔也會一起保留）']]);
  if(!ans)return;
  let burnIt=ans==='yes';
  if(burnIt&&!G.video.canBurn()){burnIt=false;G.toast('這支手機不支援影片加浮水印，先只存原檔')}
  const f=G.fieldsNow(),wm=JSON.parse(JSON.stringify(G.S.wm)),pid=G.S.active;let n=0,noAudio=false;
  for(let i=0;i<files.length;i++){
    const file=files[i],base=String(file.name||'影片').replace(/\.[^.]+$/,'')||'影片',t=file.lastModified||Date.now();
    const tag=files.length>1?'（'+(i+1)+'/'+files.length+'）':'';
    G.busy('讀取影片'+tag+'…');let info;try{info=await G.video.makeThumb(file)}finally{G.busy(false)}
    const mime=file.type||mimeOf(file.name);
    try{await G.video.save({t,pid,blob:file,mime,dur:info.dur,thumb:info.thumb,w:info.w,h:info.h,f,wm:null,name:burnIt?base+' 原檔':base});n++}
    catch(e){G.toast('存檔失敗（可能空間不足）');break}
    if(burnIt){
      const r=await burn(file,f,t,wm,'加浮水印'+tag);
      if(r){if(r.noAudio)noAudio=true;
        try{await G.video.save({t,pid,blob:r.blob,mime:r.mime,dur:r.dur||info.dur,thumb:r.thumb||info.thumb,w:r.w,h:r.h,f,wm,name:base+' 浮水印'});n++}
        catch(e){G.toast('存檔失敗（可能空間不足）');break}}
    }
  }
  if(n)G.toast('已存 '+n+' 段影片'+(noAudio?'（浮水印版沒有聲音）':''));
};

/* ================= 播放頁 ================= */
G.video.open=async id=>{
  const r=await G.db.get('v',id);if(!r)return G.toast('找不到這段影片');
  const url=URL.createObjectURL(r.blob);
  const F=G.full(r.name||'影片',{onClose:()=>{try{const v=F.body.querySelector('video');v&&v.pause()}catch(e){}URL.revokeObjectURL(url)}});
  const render=()=>{const P=G.proj(r.pid);
    F.el.querySelector('.fh h2').textContent=r.name||'影片';
    F.body.innerHTML='<video class="vd-player" controls playsinline preload="metadata" src="'+url+'"></video>'+
      '<div class="card" style="margin-top:12px"><div class="t" style="font-weight:900;font-size:19px;word-break:break-all">'+G.esc(r.name||'影片')+(r.wm?' <span class="pill blue">有浮水印</span>':'')+'</div>'+
      '<div class="hint">'+G.fD(r.t)+' '+G.fTime(r.t)+'・長度 '+fmtDur(r.dur)+'・'+G.mb(r.blob.size||0)+'</div>'+
      '<div class="hint">案場：'+G.esc(P?P.name:'（案場已刪除）')+'</div></div>'+
      '<div class="g2"><button class="btn pri" data-a="share" type="button">'+G.IC.share+'分享</button><button class="btn line" data-a="dl" type="button">'+G.IC.dl+'下載</button></div>'+
      '<div class="g2" style="margin-top:10px"><button class="btn line sm" data-a="ren" type="button">'+G.IC.edit+'改名</button><button class="btn line sm" data-a="mv" type="button">'+G.IC.folder+'移到其他案場</button></div>'+
      '<button class="btn red sm full" data-a="del" type="button" style="margin-top:10px">'+G.IC.trash+'刪除這段影片</button>';
    const on=(a,fn)=>F.body.querySelector('[data-a='+a+']').onclick=fn;
    on('share',()=>G.out(r.blob,G.video.fileName(r),{share:true}));
    on('dl',()=>G.out(r.blob,G.video.fileName(r),{share:false}));
    on('ren',async()=>{const v=await G.input('影片名稱',{value:r.name||'',clear:false});if(v){r.name=v;await G.db.put('v',r);render()}});
    on('mv',async()=>{const v=await G.pick('移到哪個案場？',G.S.projects.map(p=>[p.id,p.name]),r.pid);if(v&&v!==r.pid){r.pid=v;await G.db.put('v',r);render();G.toast('已移到「'+(G.proj(v)||{}).name+'」')}});
    on('del',async()=>{if(!await G.ask('要刪除這段影片嗎？','刪除','「'+(r.name||'影片')+'」刪除後無法復原'))return;await G.db.del('v',r.id);F.close();G.toast('已刪除')});
  };
  render();return F;
};

/* ================= 清單 ================= */
let listEl=null,listUrls=[],showAll=false;
G.video.renderList=async el=>{
  listEl=el;
  const all=await G.list('v'),P=G.cur()||{},vids=showAll?all:all.filter(v=>v.pid===P.id);
  if(listEl!==el)return;
  listUrls.forEach(u=>URL.revokeObjectURL(u));listUrls=[];
  const days=new Map();vids.forEach(v=>{const k=G.dkey(v.t);if(!days.has(k))days.set(k,[]);days.get(k).push(v)});
  el.innerHTML='<button class="btn pri full" data-a="imp" type="button" style="min-height:64px;font-size:20px">'+G.IC.plus+'匯入影片</button>'+
    '<select data-a="flt" style="margin:12px 0 0"><option value="cur">只看目前案場：'+G.esc(P.name||'')+'</option><option value="all"'+(showAll?' selected':'')+'>全部案場（'+all.length+' 段）</option></select>'+
    (vids.length?[...days.values()].map(list=>'<div class="vd-day">'+G.fD(list[0].t)+'<small>'+list.length+' 段</small></div><div class="vd-grid">'+list.map(v=>{
      let im='';if(v.thumb){const u=URL.createObjectURL(v.thumb);listUrls.push(u);im='<img src="'+u+'" alt="" loading="lazy">'}
      const pj=showAll?G.proj(v.pid):null;
      return '<button class="vd-t" type="button" data-id="'+G.esc(v.id)+'"><div class="im">'+im+'<span class="pl">'+(im?'':G.IC.video)+'</span>'+
        (v.wm?'<span class="badge wmk">浮水印</span>':'')+'<span class="du">'+fmtDur(v.dur)+'</span></div>'+
        '<div class="nm">'+G.esc(v.name||'影片')+'</div><div class="sb">'+G.fTime(v.t)+(pj?'・'+G.esc(pj.name):'')+'</div></button>'}).join('')+'</div>').join('')
      :'<div class="empty">'+G.IC.video.replace('<svg','<svg width="48" height="48" style="margin:0 auto 8px"')+'還沒有影片<br>可以用相機錄影，或按上面「匯入影片」</div>');
  el.querySelector('[data-a=imp]').onclick=()=>G.video.import(pickVideos());
  el.querySelector('[data-a=flt]').onchange=e=>{showAll=e.target.value==='all';G.video.renderList(el)};
  G.$$('[data-id]',el).forEach(b=>b.onclick=()=>G.video.open(b.dataset.id));
};
G.on('data:v',()=>{if(listEl&&listEl.isConnected)G.video.renderList(listEl)});
})();
