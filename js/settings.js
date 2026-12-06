/* 工地相機 V2：設定（公司、案場、浮水印、相機、常用資料、外觀、備份還原） */
'use strict';
(()=>{
const G=window.G,esc=G.esc,IC=G.IC;
G.css(`
.st .item .ic{width:44px;height:44px;border-radius:10px;background:var(--field);display:grid;place-items:center;flex:none;overflow:hidden;border:1px solid var(--line)}
.st .item .ic img{width:100%;height:100%;object-fit:contain}
.st .item .ic svg{width:24px;height:24px}
.wmf{display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--line)}
.wmf label{flex:1;display:flex;align-items:center;gap:10px;font-size:17px;cursor:pointer}
.wmf input[type=checkbox]{width:24px;height:24px;accent-color:var(--ink)}
.wmf button{width:42px;height:42px;border-radius:10px;border:1.5px solid var(--line);background:var(--card);cursor:pointer;font-size:18px}
.sw{display:flex;gap:10px;flex-wrap:wrap}
.sw button{width:46px;height:46px;border-radius:50%;border:3px solid var(--line);cursor:pointer}
.sw button.on{border-color:var(--ink);box-shadow:0 0 0 3px var(--acc)}
.wpv{position:sticky;top:64px;z-index:1;border-radius:14px;overflow:hidden;background:#2b2f31;margin-bottom:12px;box-shadow:0 6px 20px rgba(0,0,0,.18)}
.wpv canvas{width:100%;display:block}
.pos4{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.tgl{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 0;border-bottom:1px solid var(--line);font-size:17px}
.tgl input{width:26px;height:26px;accent-color:var(--ink)}
`);
const it=(ic,t,s,r)=>'<div class="ic">'+ic+'</div><div><div class="t">'+t+'</div>'+(s?'<div class="s">'+s+'</div>':'')+'</div>'+(r?'<span class="r">'+r+'</span>':'<span class="r">›</span>');

G.page('set',async el=>{
  const S=G.S,ps=await G.photos();
  el.innerHTML=`<div class="st"><h2>設定</h2>
    <div class="note">照片只存在這支手機裡，不會上傳。換手機或清除瀏覽器資料前，請先「備份」。</div>
    <div class="list">
      <button class="item" data-a="proj">${it(IC.folder,'案場管理','目前：'+esc(G.cur()?.name)+'，共 '+S.projects.length+' 個案場')}</button>
      <button class="item" data-a="comp">${it(G.comp(G.cur()?.cid)?.logo?'<img src="'+G.comp(G.cur()?.cid).logo+'" alt="">':IC.users,'公司資料與 LOGO',S.companies.map(c=>esc(c.name)).join('、'))}</button>
      <button class="item" data-a="wm">${it(IC.edit,'浮水印設定','樣式、欄位、順序、大小、透明度、字型、顏色')}</button>
      <button class="item" data-a="cam">${it(IC.cam,'相機設定','畫質、比例、定位、天氣、快門聲、左右手')}</button>
      <button class="item" data-a="lists">${it(IC.check,'常用資料','區域、工項、工作內容、廠商…快速填寫的清單')}</button>
      <button class="item" data-a="look">${it('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 0 0 16z" fill="currentColor"/></svg>','外觀','深色／淺色、主題顏色')}</button>
      <button class="item" data-a="backup">${it(IC.dl,'備份與還原','換手機搬資料、保存全部照片與紀錄')}</button>
      <button class="item" data-a="help">${it('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14M12 17.5v.01"/></svg>','使用說明','第一次用看這裡')}</button>
    </div>
    <p class="hint" style="margin-top:16px">工地相機 V${G.ver}・照片 ${ps.length} 張</p>
    <button class="btn red full" data-a="wipe" style="margin-top:10px">清除全部資料</button></div>`;
  el.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>({proj:projects,comp:companies,wm:G.wmSettings,cam:camSet,lists,look,backup,help:G.help,wipe})[b.dataset.a]())});
const back=()=>{if(G.tab==='set')G.refresh()};

/* ---------- 案場 ---------- */
async function projects(){const F=G.full('案場管理',{onClose:back});
  F.extra.innerHTML='<button class="chip" id="pAdd">＋ 新增</button>';
  const draw=async(q='')=>{const ps=await G.photos(),cnt={};ps.forEach(p=>cnt[p.pid]=(cnt[p.pid]||0)+1);
    const L=G.S.projects.filter(p=>!q||[p.name,p.address,G.comp(p.cid)?.name].join(' ').includes(q));
    F.body.querySelector('#pl').innerHTML=L.map(p=>'<button class="item" data-id="'+p.id+'"><div class="ic" style="width:44px;height:44px;border-radius:10px;display:grid;place-items:center;background:'+(p.id===G.S.active?'var(--acc)':'var(--field)')+'">'+IC.folder+'</div><div><div class="t">'+esc(p.name)+(p.id===G.S.active?' <span class="badge">目前</span>':'')+'</div><div class="s">'+esc([G.comp(p.cid)?.name,p.address].filter(Boolean).join('・'))+'・'+(cnt[p.id]||0)+' 張</div></div><span class="r">›</span></button>').join('')||'<div class="empty">找不到</div>';
    F.body.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>editProject(b.dataset.id,()=>draw(q)))};
  F.body.innerHTML='<input type="search" id="pq" placeholder="搜尋案場名稱、地址" style="margin-bottom:10px"><div class="list" id="pl"></div>';
  F.body.querySelector('#pq').oninput=e=>draw(e.target.value.trim());
  F.extra.querySelector('#pAdd').onclick=()=>editProject(null,()=>draw());draw()}
async function editProject(id,done){const P=id?G.proj(id):{id:G.uid(),name:'',address:'',cid:G.cur()?.cid||G.S.companies[0].id,created:Date.now()};
  const o=G.sheet('<h3>'+(id?'修改案場':'新增案場')+'</h3><label class="l">案場名稱</label><input type="text" id="pn" value="'+esc(P.name)+'"><label class="l">工程地址</label><input type="text" id="pa" value="'+esc(P.address)+'"><label class="l">公司</label><select id="pc">'+G.S.companies.map(c=>'<option value="'+c.id+'"'+(c.id===P.cid?' selected':'')+'>'+esc(c.name)+'</option>').join('')+'</select>'+
    '<div class="g2" style="margin-top:16px">'+(id?'<button class="btn line" data-a="use">設為目前案場</button>':'<span></span>')+'<button class="btn pri" data-a="ok">儲存</button></div>'+(id&&G.S.projects.length>1?'<button class="btn red full" data-a="del" style="margin-top:10px">刪除這個案場</button>':''));
  o.querySelector('[data-a=ok]').onclick=async()=>{const n=o.querySelector('#pn').value.trim();if(!n)return G.toast('請輸入案場名稱');
    if(G.S.projects.some(p=>p.name===n&&p.id!==P.id)&&!await G.ask('已經有同名的案場「'+n+'」，確定要用這個名字？','確定'))return;
    const old={...P};P.name=n;P.address=o.querySelector('#pa').value.trim();P.cid=o.querySelector('#pc').value;
    if(!id){G.S.projects.push(P);G.S.active=P.id}G.save();o.remove();
    if(id&&(old.name!==P.name||old.address!==P.address||old.cid!==P.cid)){const C=G.comp(P.cid);const ps=(await G.photos()).filter(p=>p.pid===P.id);
      if(ps.length&&await G.ask('要把這個案場的 '+ps.length+' 張舊照片也改成新的名稱／地址嗎？','一起改')){G.busy('更新中…');for(const p of ps){p.f.project=P.name;p.f.address=P.address;if(C){p.f.company=C.name;p.f.logo=C.logo}p.v=(p.v||0)+1;await G.db.put('p',p)}G.busy(false)}}
    G.emit('project');G.toast('已儲存');done&&done()};
  const u=o.querySelector('[data-a=use]');if(u)u.onclick=()=>{G.S.active=P.id;G.save();G.emit('project');o.remove();G.toast('目前案場：'+P.name);done&&done()};
  const d=o.querySelector('[data-a=del]');if(d)d.onclick=async()=>{const ps=(await G.photos()).filter(p=>p.pid===P.id);o.remove();
    const v=ps.length?await G.pick('「'+P.name+'」有 '+ps.length+' 張照片，要怎麼處理？',[['move','照片移到其他案場'],['del','照片一起刪除']]):'del';if(!v)return;
    if(v==='del'&&ps.length&&!await G.ask('確定刪除案場和 '+ps.length+' 張照片？','刪除','刪了就救不回來。'))return;
    let to=null;if(v==='move'){to=await G.pick('移到哪個案場？',G.S.projects.filter(p=>p.id!==P.id).map(p=>[p.id,p.name]));if(!to)return}
    for(const p of ps){if(v==='del')await G.db.del('p',p.id);else{const T=G.proj(to);p.pid=to;p.f.project=T.name;p.v=(p.v||0)+1;await G.db.put('p',p)}}
    G.S.projects=G.S.projects.filter(p=>p.id!==P.id);if(G.S.active===P.id)G.S.active=G.S.projects[0].id;G.save();G.emit('project');G.toast('已刪除案場');done&&done()}}

/* ---------- 公司 ---------- */
async function companies(){const F=G.full('公司資料與 LOGO',{onClose:back});F.extra.innerHTML='<button class="chip" id="cAdd">＋ 新增</button>';
  const draw=()=>{F.body.innerHTML='<p class="hint" style="margin-bottom:10px">可以存好幾家公司，每個案場選要用哪一家。</p><div class="list">'+G.S.companies.map(c=>'<button class="item" data-id="'+c.id+'"><div class="ic">'+(c.logo?'<img src="'+c.logo+'" alt="">':'LOGO')+'</div><div><div class="t">'+esc(c.name)+'</div><div class="s">'+G.S.projects.filter(p=>p.cid===c.id).length+' 個案場</div></div><span class="r">›</span></button>').join('')+'</div>';
    F.body.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>edit(G.S.companies.find(c=>c.id===b.dataset.id)))};
  const edit=c=>{const isNew=!c;c=c||{id:G.uid(),name:'',logo:''};let logo=c.logo;
    const o=G.sheet('<h3>'+(isNew?'新增公司':'修改公司')+'</h3><label class="l">公司名稱</label><input type="text" id="cn" value="'+esc(c.name)+'"><label class="l">LOGO（會出現在浮水印上）</label><div class="row"><div class="ic" id="cl" style="width:84px;height:84px;border-radius:12px;border:1.5px dashed var(--line);display:grid;place-items:center;overflow:hidden;background:var(--field)">'+(logo?'<img src="'+logo+'" style="width:100%;height:100%;object-fit:contain">':'無')+'</div><div style="flex:1;display:grid;gap:8px"><button class="btn line sm" data-a="up">選擇 LOGO 圖片</button><button class="btn line sm" data-a="rm">移除 LOGO</button></div></div>'+
      '<div class="g2" style="margin-top:16px">'+(!isNew&&G.S.companies.length>1?'<button class="btn red" data-a="del">刪除</button>':'<span></span>')+'<button class="btn pri" data-a="ok">儲存</button></div>');
    const show=()=>o.querySelector('#cl').innerHTML=logo?'<img src="'+logo+'" style="width:100%;height:100%;object-fit:contain">':'無';
    o.querySelector('[data-a=up]').onclick=()=>{const i=document.createElement('input');i.type='file';i.accept='image/*';i.onchange=async()=>{const f=i.files[0];if(!f)return;const im=await G.blobImg(f);const s=Math.min(1,320/Math.max(im.width,im.height)),cv=document.createElement('canvas');cv.width=Math.round(im.width*s);cv.height=Math.round(im.height*s);cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);logo=cv.toDataURL('image/png');show()};i.click()};
    o.querySelector('[data-a=rm]').onclick=()=>{logo='';show()};
    o.querySelector('[data-a=ok]').onclick=async()=>{const n=o.querySelector('#cn').value.trim();if(!n)return G.toast('請輸入公司名稱');c.name=n;c.logo=logo;if(isNew)G.S.companies.push(c);G.save();o.remove();
      const ps=(await G.photos()).filter(p=>G.proj(p.pid)?.cid===c.id&&(p.f.company!==c.name||p.f.logo!==c.logo));
      if(ps.length&&await G.ask('要把 '+ps.length+' 張舊照片的公司名稱／LOGO 也更新嗎？','一起更新')){for(const p of ps){p.f.company=c.name;p.f.logo=c.logo;p.v=(p.v||0)+1;await G.db.put('p',p)}}
      G.emit('fields');draw()};
    const d=o.querySelector('[data-a=del]');if(d)d.onclick=async()=>{if(!await G.ask('刪除「'+c.name+'」？','刪除'))return;G.S.companies=G.S.companies.filter(x=>x.id!==c.id);G.S.projects.forEach(p=>{if(p.cid===c.id)p.cid=G.S.companies[0].id});G.save();o.remove();draw()}};
  F.extra.querySelector('#cAdd').onclick=()=>edit(null);draw()}

/* ---------- 浮水印 ---------- */
G.wmSettings=()=>{const W=G.S.wm,F=G.full('浮水印設定',{onClose:()=>{G.emit('fields');back()}});
  let sample=null;
  const pv=async()=>{const c=F.body.querySelector('#wc');if(!sample){const ph=(await G.photos())[0];sample=ph?await G.imgOf(ph):(()=>{const c2=document.createElement('canvas');c2.width=1600;c2.height=1200;const g=c2.getContext('2d');g.fillStyle='#8f918c';g.fillRect(0,0,1600,1200);g.fillStyle='#7a8c99';g.fillRect(0,380,1600,70);g.fillStyle='#c9a24a';g.fillRect(0,620,1600,50);return c2})()}
    G.paint(c,sample,{f:G.fieldsNow(),t:Date.now(),wm:W},1200)};
  const ch=()=>{G.save();pv();G.emit('wm')};
  const draw=()=>{const lab=Object.fromEntries(G.WF);(W.custom||[]).forEach(c=>lab[c.id]=c.label);
    const order=['company',...W.order.filter(k=>k!=='company'),...(W.custom||[]).map(c=>c.id).filter(k=>!W.order.includes(k))];
    F.body.innerHTML=`<div class="wpv"><canvas id="wc"></canvas></div>
      <div class="card"><label class="l">樣式</label><div class="chips" id="wt">${G.TPLS.map(([k,l])=>'<button class="chip'+(W.tpl===k?' on':'')+'" data-v="'+k+'">'+l+'</button>').join('')}</div>
      <label class="l">標題（黑板最上面）</label><div class="chips" id="wti">${G.TITLES.map(t=>'<button class="chip'+(W.title===t?' on':'')+'" data-v="'+esc(t)+'">'+(t||'不要標題')+'</button>').join('')}<button class="chip" data-v="_c">自訂…</button></div>
      <label class="l">位置（也可以在相機畫面直接拖曳）</label><div class="pos4" id="wp">${[['左上',0,0],['右上',1,0],['左下',0,1],['右下',1,1]].map(p=>'<button class="btn sm '+(W.x===p[1]&&W.y===p[2]?'pri':'line')+'" data-x="'+p[1]+'" data-y="'+p[2]+'">'+p[0]+'</button>').join('')}</div>
      <label class="l">大小：<span id="wsz">${Math.round(W.size*100)}%</span></label><input type="range" id="ws" min="0.6" max="1.8" step="0.05" value="${W.size}">
      <label class="l">底色透明度：<span id="wop">${Math.round(W.opacity*100)}%</span></label><input type="range" id="wo" min="0.2" max="1" step="0.05" value="${W.opacity}">
      <label class="l">字型</label><div class="seg" id="wf">${[['sans','黑體'],['serif','明體'],['kai','楷體']].map(f=>'<button data-v="'+f[0]+'" class="'+(W.font===f[0]?'on':'')+'">'+f[1]+'</button>').join('')}</div>
      <label class="l">文字顏色（資訊條、角落文字）</label><div class="sw" id="wcol">${['#ffffff','#f2b705','#ffd84d','#7fe0a1','#8fc3ff','#ff8a80','#1b1d1e'].map(c=>'<button data-v="'+c+'" class="'+(W.color===c?'on':'')+'" style="background:'+c+'" aria-label="顏色"></button>').join('')}</div></div>
      <div class="card"><div class="row sb"><h3 style="margin:0">要顯示的欄位與順序</h3><button class="chip" id="wadd">＋ 自訂欄位</button></div>
      ${order.map((k,i)=>'<div class="wmf"><label><input type="checkbox" data-k="'+k+'"'+((k.startsWith('c_')?W.show[k]!==0:W.show[k])?' checked':'')+'>'+esc(lab[k]||k)+(k==='company'?'（標題列）':'')+'</label>'+(k==='company'?'':'<button data-up="'+k+'" aria-label="上移"'+(i<2?' disabled':'')+'>↑</button><button data-dn="'+k+'" aria-label="下移"'+(i===order.length-1?' disabled':'')+'>↓</button>')+(k.startsWith('c_')?'<button data-rm="'+k+'" aria-label="刪除">✕</button>':'')+'</div>').join('')}
      </div><button class="btn line full" id="wreset">恢復預設樣式</button>`;
    pv();const q=s=>F.body.querySelector(s);
    q('#wt').querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{W.tpl=b.dataset.v;if(W.tpl==='bar')W.x=0;ch();draw()});
    q('#wti').querySelectorAll('[data-v]').forEach(b=>b.onclick=async()=>{let v=b.dataset.v;if(v==='_c'){v=await G.input('自訂標題',{value:W.title});if(v==null)return}W.title=v;ch();draw()});
    q('#wp').querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{W.x=+b.dataset.x;W.y=+b.dataset.y;ch();draw()});
    q('#ws').oninput=e=>{W.size=+e.target.value;q('#wsz').textContent=Math.round(W.size*100)+'%';ch()};
    q('#wo').oninput=e=>{W.opacity=+e.target.value;q('#wop').textContent=Math.round(W.opacity*100)+'%';ch()};
    q('#wf').querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{W.font=b.dataset.v;ch();draw();document.fonts&&document.fonts.ready.then(pv)});
    q('#wcol').querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{W.color=b.dataset.v;ch();draw()});
    F.body.querySelectorAll('[data-k]').forEach(c=>c.onchange=()=>{W.show[c.dataset.k]=c.checked?1:0;ch()});
    const mv=(k,d)=>{const o=order.filter(x=>x!=='company'),i=o.indexOf(k),j=i+d;if(j<0||j>=o.length)return;[o[i],o[j]]=[o[j],o[i]];W.order=o;ch();draw()};
    F.body.querySelectorAll('[data-up]').forEach(b=>b.onclick=()=>mv(b.dataset.up,-1));F.body.querySelectorAll('[data-dn]').forEach(b=>b.onclick=()=>mv(b.dataset.dn,1));
    F.body.querySelectorAll('[data-rm]').forEach(b=>b.onclick=async()=>{if(!await G.ask('刪除這個自訂欄位？','刪除'))return;W.custom=W.custom.filter(c=>c.id!==b.dataset.rm);W.order=W.order.filter(k=>k!==b.dataset.rm);delete W.show[b.dataset.rm];ch();draw()});
    q('#wadd').onclick=async()=>{const n=await G.input('自訂欄位名稱（例如：樓層、圖號、檢查人）',{clear:false});if(!n)return;const id='c_'+G.uid();W.custom.push({id,label:n});W.order.push(id);W.show[id]=1;ch();draw();G.toast('已新增，拍照時可以填「'+n+'」')};
    q('#wreset').onclick=async()=>{if(!await G.ask('恢復預設浮水印樣式？','恢復','自訂欄位會保留。'))return;const cu=W.custom;Object.assign(W,JSON.parse(JSON.stringify(G.DEF.wm)));W.custom=cu;cu.forEach(c=>{W.order.push(c.id);W.show[c.id]=1});ch();draw()}};
  draw()};

/* ---------- 相機 ---------- */
function camSet(){const C=G.S.cam,F=G.full('相機設定',{onClose:back});
  const draw=()=>{F.body.innerHTML=`<div class="card"><label class="l">畫質</label><div class="seg" id="cq">${[['high','高畫質'],['std','標準'],['save','省空間']].map(x=>'<button data-v="'+x[0]+'" class="'+(C.quality===x[0]?'on':'')+'">'+x[1]+'</button>').join('')}</div><p class="hint">標準約 2400 像素，夠印 A4 報告；高畫質檔案大約大 2 倍。</p>
    <label class="l">照片比例</label><div class="seg" id="cr">${['4:3','3:4','1:1','16:9','9:16'].map(x=>'<button data-v="'+x+'" class="'+(C.ratio===x?'on':'')+'">'+x+'</button>').join('')}</div>
    <label class="l">橫拍時按鈕在</label><div class="seg" id="ch"><button data-v="l" class="${C.hand==='l'?'on':''}">左手邊</button><button data-v="r" class="${C.hand!=='l'?'on':''}">右手邊</button></div>
    ${[['autoLoc','自動帶入地點（GPS 地址）'],['autoWx','自動帶入天氣和溫度'],['grid','顯示九宮格'],['level','顯示水平儀'],['sound','快門聲']].map(([k,l])=>'<label class="tgl">'+l+'<input type="checkbox" data-k="'+k+'"'+(C[k]?' checked':'')+'></label>').join('')}
    <p class="hint">地點和天氣要有網路和定位權限；沒有的話可以自己打字。按音量鍵拍照是 iPhone／Android 內建相機才有，網頁版用畫面上的快門鍵。</p></div>`;
    const sg=(id,k)=>F.body.querySelectorAll('#'+id+' [data-v]').forEach(b=>b.onclick=()=>{C[k]=b.dataset.v;G.save();draw()});sg('cq','quality');sg('cr','ratio');sg('ch','hand');
    F.body.querySelectorAll('[data-k]').forEach(c=>c.onchange=()=>{C[c.dataset.k]=c.checked?1:0;G.save()})};draw()}

/* ---------- 常用資料 ---------- */
function lists(){const F=G.full('常用資料',{onClose:back});const L=G.S.lists,names=[['area','工作區域'],['item','工項'],['work','工作內容'],['building','棟別'],['contractor','廠商'],['note','備註'],['by','拍攝人'],['loc','地點'],...(G.S.wm.custom||[]).map(c=>[c.id,c.label])];
  const draw=()=>{F.body.innerHTML='<p class="hint" style="margin-bottom:10px">拍照時點欄位，就會出現這些選項，點一下就填好。用過的值也會自動加進來。</p>'+names.map(([k,l])=>'<div class="card"><div class="row sb"><h3 style="margin:0">'+esc(l)+'</h3><button class="chip" data-add="'+k+'">＋ 新增</button></div><div class="chips" style="margin-top:10px">'+((L[k]||[]).map((v,i)=>'<button class="chip" data-k="'+k+'" data-i="'+i+'">'+esc(v)+' ✕</button>').join('')||'<span class="hint">（還沒有）</span>')+'</div></div>').join('');
    F.body.querySelectorAll('[data-add]').forEach(b=>b.onclick=async()=>{const k=b.dataset.add,v=await G.input('新增（可一次貼多行）',{multi:true,clear:false});if(!v)return;L[k]=[...new Set([...(L[k]||[]),...v.split(/\n+/).map(s=>s.trim()).filter(Boolean)])];G.save();draw()});
    F.body.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{L[b.dataset.k].splice(+b.dataset.i,1);G.save();draw()})};draw()}

/* ---------- 外觀 ---------- */
function look(){const o=G.sheet('<h3>外觀</h3><label class="l">深色／淺色</label><div class="seg" id="lt">'+[['auto','跟手機一樣'],['light','淺色'],['dark','深色']].map(x=>'<button data-v="'+x[0]+'" class="'+(G.S.theme===x[0]?'on':'')+'">'+x[1]+'</button>').join('')+'</div><label class="l">主題顏色</label><div class="sw" id="la">'+['#f2b705','#ff7a1a','#e5484d','#2f9e66','#1f6feb','#7c5cff','#0fa3b1'].map(c=>'<button data-v="'+c+'" class="'+(G.S.accent===c?'on':'')+'" style="background:'+c+'" aria-label="顏色"></button>').join('')+'</div>');
  o.querySelectorAll('#lt [data-v]').forEach(b=>b.onclick=()=>{G.S.theme=b.dataset.v;G.save();G.applyTheme();o.querySelectorAll('#lt button').forEach(x=>x.classList.toggle('on',x===b))});
  o.querySelectorAll('#la [data-v]').forEach(b=>b.onclick=()=>{G.S.accent=b.dataset.v;G.save();G.applyTheme();o.querySelectorAll('#la button').forEach(x=>x.classList.toggle('on',x===b))})}

/* ---------- 備份與還原 ---------- */
const ext=t=>/png/.test(t)?'png':/mp4/.test(t)?'mp4':/quicktime/.test(t)?'mov':/webm/.test(t)?'webm':'jpg';
async function doBackup(withMedia){
  const meta={app:'gdcam',ver:G.ver,t:Date.now(),S:G.S,p:[],v:[],d:[],r:await G.db.all('r')},files=[];let n=0;
  const ps=await G.db.all('p'),vs=withMedia?await G.db.all('v'):[],ds=await G.db.all('d'),tot=ps.length+vs.length+ds.length;
  for(const p of ps){G.busy('打包中 '+(++n)+'／'+tot);const {blob,...m}=p;const fn='p/'+p.id+'.'+ext(blob.type);m.file=fn;meta.p.push(m);files.push({name:fn,data:await G.u8(blob)})}
  for(const v of vs){G.busy('打包中 '+(++n)+'／'+tot);const {blob,thumb,...m}=v;m.file='v/'+v.id+'.'+ext(v.mime||blob.type);if(thumb){m.thumbFile='v/'+v.id+'_t.jpg';files.push({name:m.thumbFile,data:await G.u8(thumb)})}meta.v.push(m);files.push({name:m.file,data:await G.u8(blob)})}
  for(const d of ds){G.busy('打包中 '+(++n)+'／'+tot);const {pages,...m}=d;m.files=[];for(let i=0;i<(pages||[]).length;i++){const fn='d/'+d.id+'_'+i+'.jpg';m.files.push(fn);files.push({name:fn,data:await G.u8(pages[i])})}meta.d.push(m)}
  files.unshift({name:'data.json',data:JSON.stringify(meta)});G.busy('壓縮中…');
  const z=await G.zip.make(files);G.busy(false);await G.out(z,'工地相機備份_'+G.dkey(Date.now()).replace(/-/g,'')+'.zip')}
async function doRestore(file){G.busy('讀取備份…');try{const m=await G.zip.read(file),dj=m.get('data.json');if(!dj)throw new Error('這不是工地相機的備份檔');
    const meta=JSON.parse(new TextDecoder().decode(dj));if(meta.app!=='gdcam')throw new Error('這不是工地相機的備份檔');
    const has={p:new Set((await G.db.all('p')).map(x=>x.id)),v:new Set((await G.db.all('v')).map(x=>x.id)),d:new Set((await G.db.all('d')).map(x=>x.id)),r:new Set((await G.db.all('r')).map(x=>x.id))};
    const mime=f=>/\.png$/.test(f)?'image/png':/\.mp4$/.test(f)?'video/mp4':/\.webm$/.test(f)?'video/webm':/\.mov$/.test(f)?'video/quicktime':'image/jpeg';let add=0,n=0;
    for(const p of meta.p){if(++n%20===0)G.busy('還原中 '+n+'／'+meta.p.length);if(has.p.has(p.id))continue;const u=m.get(p.file);if(!u)continue;const {file,...r}=p;r.blob=new Blob([u],{type:mime(file)});await G.db.put('p',r);add++}
    for(const v of meta.v||[]){if(has.v.has(v.id))continue;const u=m.get(v.file);if(!u)continue;const {file,thumbFile,...r}=v;r.blob=new Blob([u],{type:r.mime||mime(file)});if(thumbFile&&m.get(thumbFile))r.thumb=new Blob([m.get(thumbFile)],{type:'image/jpeg'});await G.db.put('v',r);add++}
    for(const d of meta.d||[]){if(has.d.has(d.id))continue;const {files:fs,...r}=d;r.pages=(fs||[]).map(f=>m.get(f)).filter(Boolean).map(u=>new Blob([u],{type:'image/jpeg'}));await G.db.put('d',r);add++}
    for(const r of meta.r||[]){if(!has.r.has(r.id)){await G.db.put('r',r);add++}}
    /* 設定：合併案場、公司、常用清單 */
    const S=G.S,B=meta.S||{};(B.companies||[]).forEach(c=>{if(!S.companies.some(x=>x.id===c.id))S.companies.push(c)});(B.projects||[]).forEach(p=>{if(!S.projects.some(x=>x.id===p.id))S.projects.push(p)});
    for(const k in (B.lists||{}))S.lists[k]=[...new Set([...(S.lists[k]||[]),...B.lists[k]])];
    if(B.wm&&await G.ask('要一起還原備份裡的浮水印樣式和相機設定嗎？','還原設定')){S.wm=B.wm;S.cam={...S.cam,...B.cam}}
    G.save();G.busy(false);G.toast('還原完成，加入 '+add+' 筆資料');G.emit('project')}catch(e){G.busy(false);G.toast('還原失敗：'+e.message)}}
function backup(){const o=G.sheet('<h3>備份與還原</h3><p class="hint">備份檔是一個 zip，包含照片、影片、文件、點工／材料紀錄和所有設定。存到雲端硬碟、LINE 或電腦，換手機時在新手機按「還原」就搬過去了。</p>'+
  '<button class="btn pri full" data-a="all" style="margin-top:12px">'+IC.dl+'完整備份（含影片）</button><button class="btn line full" data-a="nov" style="margin-top:8px">備份（不含影片，檔案較小）</button><button class="btn dark full" data-a="res" style="margin-top:8px">'+IC.share+'從備份檔還原</button><p class="hint">還原不會刪掉手機上現有的資料，只會把備份裡沒有的加進來。</p>');
  o.querySelector('[data-a=all]').onclick=()=>{o.remove();doBackup(true)};o.querySelector('[data-a=nov]').onclick=()=>{o.remove();doBackup(false)};
  o.querySelector('[data-a=res]').onclick=()=>{const i=document.createElement('input');i.type='file';i.accept='.zip,application/zip';i.onchange=()=>{o.remove();if(i.files[0])doRestore(i.files[0])};i.click()}}

async function wipe(){if(!await G.ask('清除全部照片、影片、文件和紀錄？','全部清除','一定要先備份！清除後救不回來。'))return;if(!await G.ask('真的確定嗎？','確定清除'))return;for(const s of ['p','v','d','r'])await G.db.clear(s);G.toast('已清除');G.refresh()}

/* ---------- 使用說明 ---------- */
G.help=()=>{const F=G.full('使用說明');F.body.innerHTML=`
  <div class="card"><h3>1. 先設定公司和案場</h3><p>「設定 → 公司資料」放公司名稱和 LOGO；「案場管理」新增案場。右上角可以隨時切換案場。</p></div>
  <div class="card"><h3>2. 拍照</h3><p>按「開相機拍照」。畫面上就看得到浮水印，下面一排是區域、工作內容、備註……點一下就能改，常用的字點一下就填好。</p>
  <p>・<b>水平儀</b>：中間的線變<b style="color:#1f7a4d">綠色</b>就是拿正了。手機平放時會變成氣泡水平儀。<br>・<b>格線</b>：九宮格幫忙構圖。<br>・<b>點畫面</b>：對焦（部分手機支援）。<br>・<b>兩指縮放</b>，或點 0.5／1x／2x。<br>・<b>拖曳浮水印</b>可以換位置，點一下浮水印可以改資料。<br>・連續按快門就是連拍，資料都會帶入。</p></div>
  <div class="card"><h3>3. 缺失改善</h3><p>類別選「缺失」拍的是改善前。改善好後，在「拍照」頁的「待改善缺失」點一下，或在相簿打開照片按「拍改善後」，就會自動配成一組，報告會排成前／後對照。</p></div>
  <div class="card"><h3>4. 報告</h3><p>「報告」可以一鍵做 Word（5 種樣式）、PDF、Excel，或把整個案場打包。相簿按「選取」挑照片，再按「做報告」也可以。</p></div>
  <div class="card"><h3>5. 加到手機桌面</h3><p><b>iPhone</b>：用 Safari 打開 → 下面「分享」鈕 → 「加入主畫面」。<br><b>Android</b>：Chrome 右上「⋮」→「加到主畫面」或「安裝應用程式」。<br>之後就像 App 一樣點開，沒網路也能拍照。</p></div>
  <div class="card"><h3>6. 一定要備份</h3><p>照片只存在這支手機的這個 App 裡。定期到「設定 → 備份與還原」做備份，換手機才搬得過去。</p></div>`;
  G.S.tutorial=1;G.save()};
})();
