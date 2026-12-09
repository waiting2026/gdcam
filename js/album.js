/* 工地相機 V2：相簿（案場分類、搜尋、批次、單張檢視、標註、重複照片、健康檢查）＋影片／文件分頁 */
'use strict';
(()=>{
const G=window.G,esc=G.esc,IC=G.IC;
G.css(`
.ab .tb{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:12px}
.ab .flt{display:flex;gap:8px;margin-bottom:10px}
.ab .flt select{flex:1}
.ab .cats{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin-bottom:6px}
.ab .day{font-size:16px;font-weight:900;margin:16px 0 8px;display:flex;justify-content:space-between;align-items:center;gap:8px}
.ab .day span{font-size:14px;color:var(--sub);font-weight:500}
.ab .day button{border:none;background:none;color:var(--blue);font-size:14px;font-weight:700;cursor:pointer;padding:4px}
.th .ck{position:absolute;top:6px;right:6px;width:28px;height:28px;border-radius:50%;border:2px solid #fff;background:rgba(0,0,0,.35);display:none}
.sel .th .ck{display:block}
.th.on .ck{background:var(--acc);border-color:var(--acc)}
.th.on .ck:after{content:"";position:absolute;left:8px;top:3px;width:7px;height:13px;border:solid var(--accInk);border-width:0 3px 3px 0;transform:rotate(45deg)}
.th.on{outline:3px solid var(--acc);outline-offset:-3px}
.th .tg{position:absolute;left:5px;bottom:5px;font-size:12px;font-weight:700;border-radius:6px;padding:1px 6px;background:rgba(0,0,0,.6);color:#fff}
.th .tg.red{background:#d92d20}.th .tg.ok{background:#1f7a4d}
.selbar{position:fixed;left:0;right:0;bottom:calc(72px + env(safe-area-inset-bottom));z-index:12;padding:0 12px}
.selbar .in{max-width:640px;margin:0 auto;background:var(--bar);color:#fff;border-radius:16px;padding:10px;display:grid;grid-template-columns:repeat(3,1fr);gap:6px;box-shadow:0 8px 24px rgba(0,0,0,.3)}
.selbar b{grid-column:1/-1;font-size:16px;padding:0 4px}
.selbar .btn{min-height:46px;padding:6px;font-size:15px}
.pv2{position:fixed;inset:0;z-index:30;background:#0e0f10;color:#fff;display:flex;flex-direction:column}
.pv2 .vh{display:flex;align-items:center;gap:8px;padding:max(10px,env(safe-area-inset-top)) 10px 8px}
.pv2 .vh button,.pv2 .vf button.k{background:rgba(255,255,255,.13);border:none;color:#fff;border-radius:12px;min-height:46px;padding:6px 12px;font-size:16px;font-weight:700;cursor:pointer;display:flex;align-items:center;gap:6px;justify-content:center}
.pv2 .vh .n{flex:1;text-align:center;font-weight:700;color:rgba(255,255,255,.8)}
.pv2 .vb{flex:1;display:grid;place-items:center;padding:6px;min-height:0;position:relative;touch-action:none}
.pv2 .vb canvas{max-width:100%;max-height:100%;display:block}
.pv2 .info{padding:6px 14px;font-size:14px;color:rgba(255,255,255,.8);max-height:22vh;overflow:auto}
.pv2 .info b{color:#fff}
.pv2 .info .tbtn{background:rgba(255,255,255,.14);border:1.5px solid rgba(255,255,255,.35);color:#fff;border-radius:10px;padding:6px 10px;font-size:16px;font-weight:800;cursor:pointer;margin-bottom:4px}
.pv2 .vf{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;padding:8px 10px calc(10px + env(safe-area-inset-bottom))}
.pv2 .vf button.k{flex-direction:column;gap:2px;font-size:13px;min-height:58px;padding:6px 2px;white-space:nowrap}
.pv2 .vf svg{width:22px;height:22px}
.pv2 .tools{display:flex;gap:6px;overflow-x:auto;padding:6px 10px;scrollbar-width:none}
.pv2 .tool{flex:none;background:rgba(255,255,255,.12);color:#fff;border:2px solid transparent;border-radius:12px;min-height:46px;padding:6px 12px;font-size:15px;font-weight:700;cursor:pointer}
.pv2 .tool.on{border-color:var(--acc);color:var(--acc)}
.pv2 .dot{flex:none;width:34px;height:34px;border-radius:50%;border:3px solid rgba(255,255,255,.35);cursor:pointer;padding:0;align-self:center}
.pv2 .dot.on{border-color:#fff}
.dupg{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:14px}
`);

let st={sub:'p',proj:'cur',cat:'',q:'',sel:false},SEL=new Set(),LIST=[];
const pname=id=>G.proj(id)?.name||'（未分類）';
const match=(p,q)=>{if(!q)return true;const s=[p.f.project,p.f.building,p.f.area,p.f.item,p.f.work,p.f.contractor,p.f.loc,p.f.note,p.f.by,p.f.cat,p.f.stage,G.fDate(p.t),...Object.values(p.f.custom||{})].join(' ').toLowerCase();return q.toLowerCase().split(/\s+/).every(w=>s.includes(w))};
async function filtered(){const all=await G.photos();return all.filter(p=>(st.proj==='all'||p.pid===(st.proj==='cur'?G.S.active:st.proj))&&(!st.cat||p.f.cat===st.cat||(st.cat==='待改善'&&p.f.cat==='缺失'&&!all.some(x=>x.grp&&x.grp===p.grp&&x.f.stage==='改善後')))&&match(p,st.q))}

G.page('album',async(el,arg)=>{
  if(arg&&arg.sub)st.sub=arg.sub;
  el.innerHTML=`<div class="ab"><div class="row sb"><h2>相簿</h2><div class="row" style="gap:6px"><button class="chip" id="aAdd">＋ 從手機加入</button><button class="chip" id="aTool">整理</button></div></div>
    <div class="seg tb" id="aSub"><button data-s="p">照片</button><button data-s="v">影片</button><button data-s="d">文件</button></div><div id="aBody"></div></div>`;
  el.querySelectorAll('#aSub button').forEach(b=>{b.classList.toggle('on',b.dataset.s===st.sub);b.onclick=()=>{st.sub=b.dataset.s;SEL.clear();st.sel=false;G.refresh()}});
  el.querySelector('#aTool').onclick=tidy;
  el.querySelector('#aAdd').onclick=()=>{if(st.sub==='v'&&G.video)return G.video.import();if(st.sub==='d'&&G.scan)return G.scan.open();G.fromPhone()};
  const body=el.querySelector('#aBody');document.querySelector('.selbar')?.remove();
  if(st.sub==='v'){return G.video?G.video.renderList(body):body.innerHTML='<div class="empty">載入中…</div>'}
  if(st.sub==='d'){return G.scan?G.scan.renderList(body):body.innerHTML='<div class="empty">載入中…</div>'}
  await drawPhotos(body);
});

async function drawPhotos(body){
  const projs=G.S.projects;LIST=await filtered();
  body.innerHTML=`<div class="flt"><select id="aProj"><option value="cur">目前案場：${esc(G.cur()?.name)}</option><option value="all">全部案場</option>${projs.filter(p=>p.id!==G.S.active).map(p=>'<option value="'+p.id+'">'+esc(p.name)+'</option>').join('')}</select><button class="chip${st.sel?' on':''}" id="aSel">${st.sel?'完成':'選取'}</button></div>
    <input type="search" id="aQ" placeholder="搜尋：區域、工項、廠商、備註、日期…" value="${esc(st.q)}" style="margin-bottom:8px">
    <div class="cats">${['','施工','查驗','缺失','待改善','進場','其他'].map(c=>'<button class="chip'+(st.cat===c?' on':'')+'" data-c="'+c+'">'+(c||'全部')+'</button>').join('')}</div>
    <div id="aList"></div>`;
  const $=s=>body.querySelector(s);$('#aProj').value=st.proj;
  $('#aProj').onchange=e=>{st.proj=e.target.value;drawPhotos(body)};
  let qt=0;$('#aQ').oninput=e=>{clearTimeout(qt);qt=setTimeout(()=>{st.q=e.target.value.trim();list()},300)};
  body.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{st.cat=b.dataset.c;body.querySelectorAll('[data-c]').forEach(x=>x.classList.toggle('on',x===b));list()});
  $('#aSel').onclick=()=>{st.sel=!st.sel;if(!st.sel)SEL.clear();drawPhotos(body)};
  async function list(){LIST=await filtered();const box=$('#aList');box.classList.toggle('sel',st.sel);
    if(!LIST.length){box.innerHTML='<div class="empty">'+(st.q||st.cat?'找不到符合的照片':'這個案場還沒有照片，到「拍照」拍一張吧。')+'</div>';bar();return}
    const days={};LIST.forEach(p=>(days[G.dkey(p.t)]=days[G.dkey(p.t)]||[]).push(p));
    box.innerHTML=Object.keys(days).map(d=>'<div class="day">'+G.fD(days[d][0].t)+'<span>'+days[d].length+' 張'+(st.sel?' <button data-day="'+d+'">全選這天</button>':'')+'</span></div><div class="grid3">'+days[d].map(p=>{
      const tg=p.f.cat==='缺失'?'<span class="tg '+(p.f.stage==='改善後'?'ok':'red')+'">'+esc(p.f.stage||'缺失')+'</span>':(p.f.cat&&p.f.cat!=='施工'?'<span class="tg">'+esc(p.f.cat)+'</span>':'');
      return '<button type="button" class="th'+(SEL.has(p.id)?' on':'')+'" data-id="'+p.id+'"><img alt="'+esc(p.f.area+' '+p.f.work)+'" loading="lazy">'+tg+'<span class="ck"></span></button>'}).join('')+'</div>').join('');
    box.querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{const ids=days[b.dataset.day].map(p=>p.id),all=ids.every(i=>SEL.has(i));ids.forEach(i=>all?SEL.delete(i):SEL.add(i));list()});
    box.querySelectorAll('.th').forEach(b=>b.onclick=()=>{const id=b.dataset.id;if(st.sel){SEL.has(id)?SEL.delete(id):SEL.add(id);b.classList.toggle('on');bar()}else view(id,LIST.map(p=>p.id))});
    bar();
    /* 縮圖：依序載入 */
    const ths=[...box.querySelectorAll('.th')];const io=new IntersectionObserver(async es=>{for(const e of es){if(!e.isIntersecting)continue;io.unobserve(e.target);const p=LIST.find(x=>x.id===e.target.dataset.id);if(p)e.target.querySelector('img').src=await G.thumb(p)}},{rootMargin:'300px'});ths.forEach(t=>io.observe(t))}
  function bar(){let b=document.querySelector('.selbar');if(!st.sel||G.tab!=='album'){b&&b.remove();return}
    if(!b){b=document.createElement('div');b.className='selbar';document.body.appendChild(b)}
    b.innerHTML='<div class="in"><b>已選 '+SEL.size+' 張</b><button class="btn pri" data-b="rep">做報告</button><button class="btn line" data-b="edit">改資料</button><button class="btn line" data-b="share">分享</button><button class="btn line" data-b="move">移到案場</button><button class="btn line" data-b="more">更多</button><button class="btn red" data-b="del">刪除</button></div>';
    b.querySelectorAll('[data-b]').forEach(x=>x.onclick=()=>batch(x.dataset.b,()=>{SEL.clear();st.sel=false;drawPhotos(body)}))}
  await list();
}
G.on('data:p',()=>{if(G.tab==='album'&&st.sub==='p'&&!document.querySelector('.pv2,.fpage,.cam'))G.refresh()});
const origGo=G.go;G.go=(t,a)=>{if(t!=='album')document.querySelector('.selbar')?.remove();origGo(t,a)};

/* ---------- 批次 ---------- */
async function batch(k,done){const ids=[...SEL];if(!ids.length)return G.toast('請先點選照片');const all=await G.photos(),ps=all.filter(p=>ids.includes(p.id));
  if(k==='rep'){done();return G.report?G.report.open(ids):G.toast('報告功能載入中')}
  if(k==='del'){if(!await G.ask('刪除 '+ids.length+' 張照片？','刪除','刪了就救不回來。'))return;G.busy('刪除中…');for(const id of ids)await G.db.del('p',id);G.busy(false);G.toast('已刪除');return done()}
  if(k==='share')return shareMany(ps,true);
  if(k==='move'){const v=await G.pick('移到哪個案場？',G.S.projects.map(p=>[p.id,p.name]));if(!v)return;const P=G.proj(v);for(const p of ps){p.pid=v;p.f.project=P.name;p.f.address=P.address||'';const C=G.comp(P.cid);if(C){p.f.company=C.name;p.f.logo=C.logo}p.v=(p.v||0)+1;await G.db.put('p',p)}G.toast('已移到「'+P.name+'」');return done()}
  if(k==='edit'){if(await editData(ps))done();return}
  if(k==='more'){const v=await G.pick('更多（'+ps.length+' 張）',[['wm','套用目前的浮水印樣式'],['text','每張加上同一段標註文字'],['raw','分享原圖（不含浮水印）'],['cat','改類別／缺失階段']]);
    if(v==='wm'){for(const p of ps){p.wm=JSON.parse(JSON.stringify(G.S.wm));p.v=(p.v||0)+1;await G.db.put('p',p)}G.toast('已套用');done()}
    else if(v==='text'){const s=await G.input('標註文字',{list:['待改善','已改善','合格','不合格','注意']});if(!s)return;for(const p of ps){p.marks=[...(p.marks||[]),{k:'text',x:.5,y:.12,s,c:'#d92d20'}];p.v=(p.v||0)+1;await G.db.put('p',p)}G.toast('已加上');done()}
    else if(v==='raw')shareMany(ps,false);
    else if(v==='cat'){const c=await G.pick('類別',G.CATS.map(x=>[x,x]));if(!c)return;let s='';if(c==='缺失')s=await G.pick('階段',[['改善前','改善前'],['改善中','改善中'],['改善後','改善後']])||'改善前';for(const p of ps){p.f.cat=c;p.f.stage=s;if(c==='缺失'&&!p.grp)p.grp=G.uid();p.v=(p.v||0)+1;await G.db.put('p',p)}G.toast('已修改');done()}}}
async function shareMany(ps,withWM){const out=[];let n=0;for(const p of ps){G.busy('準備照片 '+(++n)+'／'+ps.length);out.push({blob:await G.photoJpeg(p,3000,{noWM:!withWM}),name:G.photoName(p)})}G.busy(false);
  const names=new Set();out.forEach((o,i)=>{let nm=o.name;while(names.has(nm))nm=nm.replace(/(\(\d+\))?\.jpg$/,'('+(i+1)+').jpg');names.add(nm);o.name=nm});
  await G.outMany(out,G.safeName(G.cur()?.name+'_照片_'+G.dkey(Date.now()))+'.zip')}
/* 改資料（一張或多張） */
const TS='width:100%;font-size:19px;padding:11px;border:1.5px solid var(--line);border-radius:12px;background:var(--field);color:var(--ink)';
async function editData(ps){const one=ps.length===1,f=one?ps[0].f:{},keys=G.fieldKeys().filter(([k])=>k!=='cat'&&k!=='_t');
  const o=G.sheet('<h3>'+(one?'修改照片資料':'批次修改 '+ps.length+' 張')+'</h3>'+(one?'':'<p class="hint">空白的欄位不會改。</p>')+
    keys.map(([k,l])=>'<label class="l">'+esc(l)+'</label><input type="text" data-k="'+k+'" value="'+esc(one?(k.startsWith('c_')?(f.custom||{})[k]:f[k])||'':'')+'" list="dl_'+k+'">'+'<datalist id="dl_'+k+'">'+(k==='company'?G.S.companies.map(c=>c.name):G.S.lists[k]||[]).map(v=>'<option value="'+esc(v)+'">').join('')+'</datalist>').join('')+
    '<label class="l">浮水印日期'+(one?'':'（空白＝不改）')+'</label><input type="date" data-k="_d" value="'+(one?G.dStr(ps[0].t):'')+'" style="'+TS+'">'+
    '<label class="l">浮水印時間'+(one?'':'（空白＝不改）')+'</label><input type="time" data-k="_h" value="'+(one?G.tStr(ps[0].t):'')+'" style="'+TS+'">'+
    '<div class="g2" style="margin-top:16px"><button class="btn line" data-a="0">取消</button><button class="btn pri" data-a="1">儲存</button></div>');
  return new Promise(res=>{o.querySelector('[data-a="0"]').onclick=()=>{o.remove();res(false)};
    o.querySelector('[data-a="1"]').onclick=async()=>{const vals={};o.querySelectorAll('[data-k]').forEach(i=>vals[i.dataset.k]=i.value.trim());o.remove();
      for(const p of ps){for(const [k] of keys){const v=vals[k];if(!one&&!v)continue;if(k.startsWith('c_')){p.f.custom=p.f.custom||{};p.f.custom[k]=v}else p.f[k]=v}
        if(vals._d||vals._h)p.t=G.applyDT(p.t,vals._d,vals._h);p.v=(p.v||0)+1;await G.db.put('p',p)}
      G.remember(vals);G.toast('已儲存');res(true)}})}

/* ---------- 單張檢視 ---------- */
G.album={view:(id,ids)=>view(id,ids),editData};
async function view(id,ids){
  const all=await G.photos();ids=ids||all.filter(p=>p.pid===(all.find(x=>x.id===id)||{}).pid).map(p=>p.id);let i=Math.max(0,ids.indexOf(id));
  const v=document.createElement('div');v.className='pv2';document.body.appendChild(v);document.body.style.overflow='hidden';
  const close=()=>{v.remove();if(!document.querySelector('.fpage,.cam'))document.body.style.overflow='';document.removeEventListener('keydown',key);if(G.tab==='album'||G.tab==='home')G.refresh()};
  const key=e=>{if(document.querySelector('.ov'))return;if(e.key==='ArrowLeft')go(-1);else if(e.key==='ArrowRight')go(1);else if(e.key==='Escape')close()};document.addEventListener('keydown',key);
  async function go(d){if(i+d<0||i+d>=ids.length)return;i+=d;await draw()}
  async function draw(){const p=(await G.photos()).find(x=>x.id===ids[i]);if(!p){ids.splice(i,1);if(!ids.length)return close();i=Math.min(i,ids.length-1);return draw()}
    const grp=p.grp?(await G.photos()).filter(x=>x.grp===p.grp):[];
    v.innerHTML='<div class="vh"><button data-a="x">← 返回</button><span class="n">'+(i+1)+'／'+ids.length+'</span><button data-a="prev" aria-label="上一張">‹</button><button data-a="next" aria-label="下一張">›</button></div>'+
      '<div class="vb"><canvas></canvas></div>'+
      '<div class="info"><button type="button" class="tbtn" data-a="time">🕒 '+G.fD(p.t)+' '+G.fTime(p.t)+' ✎</button>　'+esc(pname(p.pid))+'<br>'+esc([p.f.building,p.f.area,p.f.item,p.f.work].filter(Boolean).join('・'))+(p.f.note?'<br>備註：'+esc(p.f.note):'')+
      (p.f.cat==='缺失'?'<br><span class="pill '+(grp.some(x=>x.f.stage==='改善後')?'ok':'red')+'">缺失・'+esc(p.f.stage||'改善前')+'</span>　同一缺失共 '+grp.length+' 張':'')+'</div>'+
      '<div class="vf">'+[['mark',IC.edit,'標註'],['data',IC.edit,'改資料'],['rot','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M20 12a8 8 0 1 1-3-6.2M20 4v5h-5"/></svg>','旋轉'],['crop','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 2v16h16M2 6h16v16"/></svg>','裁切'],
        ['share',IC.share,'分享'],['raw',IC.img,'存原圖'],['wmt',IC.img,p.nowm?'加浮水印':'拿掉浮水印'],[p.f.cat==='缺失'?'fix':'cat',IC.cam,p.f.cat==='缺失'?'拍改善後':'設為缺失'],['del',IC.trash,'刪除']].map(b=>'<button class="k" data-a="'+b[0]+'">'+b[1]+b[2]+'</button>').join('')+'</div>';
    const c=v.querySelector('canvas');await G.renderPhoto(p,2000).then(r=>{c.width=r.width;c.height=r.height;c.getContext('2d').drawImage(r,0,0)});
    /* 左右滑 */
    let sx=null;const vb=v.querySelector('.vb');vb.onpointerdown=e=>{sx=e.clientX};vb.onpointerup=e=>{if(sx!=null&&Math.abs(e.clientX-sx)>60)go(e.clientX<sx?1:-1);sx=null};
    v.querySelectorAll('[data-a]').forEach(b=>b.onclick=async()=>{const a=b.dataset.a;
      if(a==='x')return close();if(a==='prev')return go(-1);if(a==='next')return go(1);
      if(a==='mark'){if(await annotate(p))draw();return}
      if(a==='data'){if(await editData([p]))draw();return}
      if(a==='time'){const r=await G.pickTime({title:'修改浮水印時間',t:p.t});if(!r||r==='now')return;p.t=G.applyDT(p.t,r.date,r.time);p.v=(p.v||0)+1;await G.db.put('p',p);G.toast('時間已修改');return draw()}
      if(a==='wmt'){p.nowm=p.nowm?0:1;p.v=(p.v||0)+1;await G.db.put('p',p);G.toast(p.nowm?'這張不顯示浮水印':'已加上浮水印');return draw()}
      if(a==='rot'){p.rot=((p.rot||0)+90)%360;p.marks=[];p.v=(p.v||0)+1;await G.db.put('p',p);if((await G.photos()).length)draw();return}
      if(a==='crop'){const r=await G.pick('裁切比例',[['','原始（不裁）'],['4:3','4:3'],['3:4','3:4'],['1:1','1:1'],['16:9','16:9'],['9:16','9:16']]);if(r==null)return;
        if(!r)p.crop=null;else{const [a1,b1]=r.split(':').map(Number);const side=(p.rot||0)%180!==0;let R=a1/b1;if(side)R=1/R;const im=await G.imgOf(p),IW=im.naturalWidth,IH=im.naturalHeight;let w=IW,h=IW/R;if(h>IH){h=IH;w=IH*R}p.crop={x:(IW-w)/2/IW,y:(IH-h)/2/IH,w:w/IW,h:h/IH}}
        p.marks=[];p.v=(p.v||0)+1;await G.db.put('p',p);draw();return}
      if(a==='share'){G.busy('準備中…');const bl=await G.photoJpeg(p,4000);G.busy(false);return G.out(bl,G.photoName(p),{share:true})}
      if(a==='raw'){G.busy('準備中…');const bl=await G.photoJpeg(p,4000,{noWM:true});G.busy(false);return G.out(bl,G.photoName(p).replace('.jpg','_原圖.jpg'),{share:true})}
      if(a==='fix'){G.cam.open({grp:p.grp||(p.grp=G.uid()),stage:'改善後',label:[p.f.area,p.f.work||p.f.note].filter(Boolean).join(' '),onClose:async n=>{if(n){const np=(await G.photos()).filter(x=>x.grp===p.grp&&!ids.includes(x.id));ids.splice(i+1,0,...np.map(x=>x.id))}draw()}});if(!p.grp)await G.db.put('p',p);return}
      if(a==='cat'){p.f.cat='缺失';p.f.stage='改善前';p.grp=p.grp||G.uid();p.v=(p.v||0)+1;await G.db.put('p',p);G.toast('已設為缺失（改善前）');return draw()}
      if(a==='del'){if(!await G.ask('刪除這張照片？','刪除'))return;await G.db.del('p',p.id);ids.splice(i,1);if(!ids.length)return close();i=Math.min(i,ids.length-1);draw()}})}
  await draw();
}

/* ---------- 標註編輯 ---------- */
const TOOLS=[['pen','畫筆'],['circle','圈'],['box','框'],['arrow','箭頭'],['dim','尺寸線'],['text','文字'],['mosaic','馬賽克']];
const COLS=['#d92d20','#f2b705','#1f7a4d','#1f5fbf','#ffffff','#1b1d1e'];
function annotate(p){return new Promise(async res=>{
  const M=JSON.parse(JSON.stringify(p.marks||[])),hist=[];let tool='circle',col='#d92d20';
  const v=document.createElement('div');v.className='pv2';v.style.zIndex=33;
  v.innerHTML='<div class="vh"><button data-a="cancel">取消</button><span class="n">標註</span><button data-a="undo">↶ 復原</button><button data-a="save" style="background:var(--acc);color:var(--accInk)">儲存</button></div><div class="vb"><canvas></canvas></div>'+
    '<div class="tools">'+TOOLS.map(t=>'<button class="tool" data-t="'+t[0]+'">'+t[1]+'</button>').join('')+'</div><div class="tools" style="padding-bottom:calc(12px + env(safe-area-inset-bottom))">'+COLS.map(c=>'<button class="dot" data-c="'+c+'" style="background:'+c+'" aria-label="顏色"></button>').join('')+'<button class="tool" data-a="clear">全部清除</button></div>';
  document.body.appendChild(v);
  const c=v.querySelector('canvas'),base=await G.renderPhoto(p,1800,{noMarks:true}),W=base.width,H=base.height;c.width=W;c.height=H;const g=c.getContext('2d');
  const redraw=(tmp)=>{g.drawImage(base,0,0);G.drawMarks(g,tmp?[...M,tmp]:M,W,H)};redraw();
  const ui=()=>{v.querySelectorAll('[data-t]').forEach(b=>b.classList.toggle('on',b.dataset.t===tool));v.querySelectorAll('[data-c]').forEach(b=>b.classList.toggle('on',b.dataset.c===col))};ui();
  v.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{tool=b.dataset.t;ui()});v.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{col=b.dataset.c;ui()});
  const pt=e=>{const r=c.getBoundingClientRect();return [G.clamp((e.clientX-r.left)/r.width,0,1),G.clamp((e.clientY-r.top)/r.height,0,1)]};
  let cur=null;
  c.style.touchAction='none';
  c.onpointerdown=async e=>{c.setPointerCapture(e.pointerId);const [x,y]=pt(e);
    if(tool==='text'){const s=await G.input('標註文字',{list:['待改善','已改善','偏移','漏水','缺件','合格','不合格']});if(s){hist.push(JSON.stringify(M));M.push({k:'text',x,y,s,c:col});redraw()}return}
    cur=tool==='pen'?{k:'pen',p:[[x,y]],c:col}:{k:tool,x1:x,y1:y,x2:x,y2:y,c:col}};
  c.onpointermove=e=>{if(!cur)return;const [x,y]=pt(e);if(cur.k==='pen')cur.p.push([x,y]);else{cur.x2=x;cur.y2=y}redraw(cur)};
  c.onpointerup=async()=>{if(!cur)return;const m=cur;cur=null;if(m.k!=='pen'&&Math.hypot(m.x2-m.x1,m.y2-m.y1)<.01){redraw();return}
    if(m.k==='dim'){const s=await G.input('尺寸（例如 120cm）',{list:['10cm','30cm','50cm','100cm','150cm']});m.s=s||''}
    hist.push(JSON.stringify(M));M.push(m);redraw()};
  const fin=ok=>{v.remove();res(ok)};
  v.querySelector('[data-a=cancel]').onclick=()=>fin(false);
  v.querySelector('[data-a=undo]').onclick=()=>{if(!hist.length)return;const h=JSON.parse(hist.pop());M.length=0;M.push(...h);redraw()};
  v.querySelector('[data-a=clear]').onclick=()=>{hist.push(JSON.stringify(M));M.length=0;redraw()};
  v.querySelector('[data-a=save]').onclick=async()=>{p.marks=M;p.v=(p.v||0)+1;await G.db.put('p',p);G.toast('已儲存標註');fin(true)};
})}

/* ---------- 整理：重複照片、健康檢查 ---------- */
async function dhash(p){if(p.hash)return p.hash;try{const im=await G.imgOf(p),c=document.createElement('canvas');c.width=9;c.height=8;const g=c.getContext('2d');g.drawImage(im,0,0,9,8);const d=g.getImageData(0,0,9,8).data;let h='';
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){const a=(y*9+x)*4,b=a+4;h+=(d[a]+d[a+1]+d[a+2])>(d[b]+d[b+1]+d[b+2])?'1':'0'}p.hash=h;await G.db.put('p',p);return h}catch(e){return ''}}
const ham=(a,b)=>{let n=0;for(let i=0;i<a.length;i++)if(a[i]!==b[i])n++;return n};
async function tidy(){const v=await G.pick('整理相簿',[['dup','找重複的照片'],['health','相簿健康檢查（修復壞掉的資料）'],['space','看手機空間用量']]);
  if(v==='dup')return dups();if(v==='health')return health();
  if(v==='space'){const s=await G.storage(),ps=await G.photos(),vs=await G.list('v'),ds=await G.list('d');const sz=a=>a.reduce((x,p)=>x+(p.blob?.size||0)+(p.pages||[]).reduce((y,b)=>y+b.size,0),0);
    G.sheet('<h3>空間用量</h3><table class="t"><tr><td>照片</td><td>'+ps.length+' 張</td><td>'+G.mb(sz(ps))+'</td></tr><tr><td>影片</td><td>'+vs.length+' 部</td><td>'+G.mb(sz(vs))+'</td></tr><tr><td>文件</td><td>'+ds.length+' 份</td><td>'+G.mb(sz(ds))+'</td></tr></table>'+(s?'<p class="hint">這個 App 可以用的空間約 '+G.mb(s.quota)+'，已用 '+G.mb(s.used)+'。</p>':'')+'<p class="hint">照片只存在這支手機裡。換手機前請到「設定 → 備份」。</p>')}}
async function dups(){const ps=(await G.photos()).filter(p=>st.proj==='all'||p.pid===(st.proj==='cur'?G.S.active:st.proj));let n=0;const hs=[];
  for(const p of ps){if(++n%10===0)G.busy('比對中 '+n+'／'+ps.length);hs.push([p,await dhash(p)])}G.busy(false);
  const used=new Set(),groups=[];hs.forEach(([p,h],i)=>{if(!h||used.has(p.id))return;const g=[p];for(let j=i+1;j<hs.length;j++){const [q,k]=hs[j];if(k&&!used.has(q.id)&&ham(h,k)<=3&&Math.abs(p.t-q.t)<3*86400000){g.push(q);used.add(q.id)}}if(g.length>1){used.add(p.id);groups.push(g)}});
  if(!groups.length)return G.toast('沒有找到重複的照片');
  const F=G.full('重複的照片（'+groups.length+' 組）');const del=new Set();groups.forEach(g=>g.slice(1).forEach(p=>del.add(p.id)));
  F.body.innerHTML='<p class="note">每組留第一張，其他打勾的會刪除。點照片可以改勾選。</p>'+groups.map(g=>'<div class="dupg">'+g.map(p=>'<button class="th'+(del.has(p.id)?' on':'')+'" data-id="'+p.id+'" style="outline-color:var(--red)"><img alt=""><span class="ck" style="display:block"></span></button>').join('')+'</div>').join('')+'<button class="btn red full" id="dDel">刪除打勾的照片</button>';
  F.body.querySelectorAll('.th').forEach(async b=>{b.onclick=()=>{const id=b.dataset.id;del.has(id)?del.delete(id):del.add(id);b.classList.toggle('on')};b.querySelector('img').src=await G.thumb(ps.find(p=>p.id===b.dataset.id))});
  F.body.querySelector('#dDel').onclick=async()=>{if(!del.size)return;if(!await G.ask('刪除 '+del.size+' 張？','刪除'))return;for(const id of del)await G.db.del('p',id);G.toast('已刪除 '+del.size+' 張');F.close();G.refresh()}}
async function health(){const ps=await G.photos();let bad=[],orphan=0,n=0;
  for(const p of ps){if(++n%10===0)G.busy('檢查中 '+n+'／'+ps.length);let ok=!!(p.blob&&p.blob.size);if(ok){try{const b=await createImageBitmap(p.blob);b.close&&b.close()}catch(e){ok=false}}if(!ok)bad.push(p);
    if(!G.proj(p.pid)){orphan++;p.pid=G.S.active;p.v=(p.v||0)+1;await G.db.put('p',p)}if(!p.f){p.f=G.fieldsNow();await G.db.put('p',p)}}
  G.busy(false);G.dirty('p');
  const o=G.sheet('<h3>健康檢查完成</h3><p>共檢查 '+ps.length+' 張照片。</p><p>'+(bad.length?'<b style="color:var(--red)">'+bad.length+' 張照片壞掉（打不開）</b>':'沒有壞掉的照片 ✓')+'</p><p>'+(orphan?'有 '+orphan+' 張照片的案場已被刪除，已移到目前案場。':'案場分類都正常 ✓')+'</p>'+(bad.length?'<button class="btn red full" id="hDel">刪除壞掉的照片</button>':'<button class="btn pri full" id="hOk">好</button>'));
  if(bad.length)o.querySelector('#hDel').onclick=async()=>{for(const p of bad)await G.db.del('p',p.id);o.remove();G.toast('已清除')};else o.querySelector('#hOk').onclick=()=>o.remove()}
})();
