/* 工地相機 V2：報告（Word 五種樣式、PDF、Excel 照片清單、整個案場打包）
   G.report.open(ids)   從相簿帶選好的照片進來
   版面先排成「區塊」（文字段落 p／表格 t／空白 sp／換頁 brk），
   同一份區塊同時拿來：畫預覽（canvas）、產生 Word（G.docx）、產生 PDF（canvas → G.pdf） */
'use strict';
(()=>{
const G=window.G,E=G.esc;
const PW=21,PH=29.7,MG=1.5,CW=PW-MG*2,AV=25.4,PT=.03528,FS=11,MAXPV=15;
const STY=[
  {k:'a',n:'施工照片紀錄表',d:'每頁 1／2／4／6 張'},
  {k:'b',n:'缺失改善對照表',d:'改善前／中／後對照'},
  {k:'c',n:'查驗缺失通知單',d:'給廠商簽收的正式表單'},
  {k:'d',n:'自主檢查／查驗紀錄表',d:'合格／不合格＋簽名'},
  {k:'e',n:'施工日報照片',d:'依日期分天＋天氣'}];

/* ---------- 小工具 ---------- */
const ymd=t=>G.dkey(t).replace(/-/g,'');
const pos=f=>[f.building,f.area].filter(Boolean).join(' ')||f.loc||'';
const desc=f=>[f.work,f.note].filter(Boolean).join('，');
const defDesc=f=>[f.item,f.work,f.note].filter(Boolean).join('，');
const most=a=>{const m={};a.filter(Boolean).forEach(v=>m[v]=(m[v]||0)+1);return Object.keys(m).sort((x,y)=>m[y]-m[x])[0]||''};
const span=ps=>{if(!ps.length)return '';const a=G.fDate(ps[0].t),b=G.fDate(ps[ps.length-1].t);return a===b?a:a+' ～ '+b};
const cut=(s,n)=>{s=String(s||'');return s.length>n?s.slice(0,n)+'…':s};
const asc=(x,y)=>x.t-y.t;
const isBad=(p,o)=>o.res&&o.res[p.id]!=null?o.res[p.id]:(/不合格|待改善/.test(p.f.note||'')||p.f.cat==='缺失');

/* ---------- 區塊 ---------- */
const P=(t,o={})=>({k:'p',t:String(t??''),sz:o.sz||FS,b:o.b,align:o.align||'center',color:o.color,after:o.after??.15});
const T=(w,rows,o={})=>({k:'t',w,rows:rows.map(r=>{r=Array.isArray(r)?{cells:r}:r;return {...r,cells:r.cells.map(c=>c!=null&&typeof c==='object'?c:{t:String(c??'')})}}),...o});
const SP=(h=.3)=>({k:'sp',eh:h});
const BRK={k:'brk'};
const lab=t=>({t,shade:'F2F2F2',b:1,align:'center'});
const tw=s=>{let n=0;for(const ch of String(s))n+=ch.charCodeAt(0)<256?.55:1;return n};
const nLines=(s,w,sz)=>{const per=Math.max(1,(w-.3)/(sz*PT));return String(s??'').split('\n').reduce((a,l)=>a+Math.max(1,Math.ceil(tw(l)/per)),0)};
const lh=sz=>sz*PT*1.3;
const cellsW=(b,r)=>{let c=0;return r.cells.map(cl=>{const s=cl.span||1,w=b.w.slice(c,c+s).reduce((a,x)=>a+x,0),x=c;c+=s;return {c:cl,w,col:x}})};
/* 估高度（公分） */
const fin=b=>{
  if(b.k==='p')b.eh=nLines(b.t,CW,b.sz)*lh(b.sz)+b.after;
  else if(b.k==='t'){b.rh=b.rows.map(r=>Math.max(r.h||.7,...cellsW(b,r).filter(x=>!x.c.vmerge&&!x.c.img).map(x=>nLines(x.c.t,x.w,x.c.sz||FS)*lh(x.c.sz||FS)+.3)));b.eh=b.rh.reduce((a,c)=>a+c,0)}
  return b};
/* 分頁：放不下就換頁；keep=要跟下一個區塊同頁 */
const paginate=L=>{const pages=[[]];let h=0;
  L.forEach((b,i)=>{const pg=pages[pages.length-1];
    if(b.k==='brk'){if(pg.length){pages.push([]);h=0}return}
    let need=b.eh;if(b.keep){for(let j=i+1;j<L.length&&L[j].k!=='brk';j++){need+=L[j].eh;if(L[j].k!=='sp')break}}
    if(h+need>AV&&pg.length){pages.push([]);h=0;if(b.k==='sp')return}
    if(!pages[pages.length-1].length&&b.k==='sp')return;
    pages[pages.length-1].push(b);h+=b.eh});
  return pages.filter(p=>p.length)};
/* 表格格子位置（含上下合併） */
const tLayout=b=>{const xs=[0];b.w.forEach(w=>xs.push(xs[xs.length-1]+w));const ys=[0];b.rh.forEach(h=>ys.push(ys[ys.length-1]+h));const out=[];
  b.rows.forEach((r,ri)=>cellsW(b,r).forEach(({c,col})=>{if(c.vmerge==='cont')return;let re=ri+1;
    if(c.vmerge==='start')while(re<b.rows.length&&(cellsW(b,b.rows[re]).find(x=>x.col===col)||{}).c?.vmerge==='cont')re++;
    out.push({x:xs[col],y:ys[ri],w:xs[col+(c.span||1)]-xs[col],h:ys[re]-ys[ri],c})}));return out};

/* 左照片、右邊多列欄位 rows [[標籤,值,格子設定,高度比例]] */
const item=(no,p,rows,hh,o={})=>{const w=no==null?[9.5,2.4,6.1]:[1.1,8.4,2.4,6.1],ws=rows.map(r=>r[3]||1),tot=ws.reduce((a,b)=>a+b,0);
  return T(w,rows.map((r,i)=>({h:hh*ws[i]/tot,cells:[...(no==null?[]:[{t:i?'':String(no),vmerge:i?'cont':'start',align:'center',b:1}]),
    i?{t:'',vmerge:'cont'}:{img:p,ih:hh,vmerge:'start'},lab(r[0]),{t:r[1]||'',...(r[2]||{})}]})),o)};
const sig=names=>T(names.map(()=>CW/names.length),[names.map(lab),{h:2.4,cells:names.map(()=>({t:'日期：　　年　　月　　日',valign:'bottom',align:'center',sz:9,color:'666666'}))}],{keep:0});
const head=(o,ps,info=true)=>{const L=[];if(o.company)L.push(P(o.company,{sz:10,color:'555555'}));L.push(P(o.name,{sz:18,b:1,after:.25}));
  if(info)L.push(P('工程名稱：'+o.proj+'　　日期：'+span(ps),{align:'left',after:.2}));return L};

/* 缺失分組：同 grp 為一組；沒有 grp 的缺失照片（或有改善階段）各自一組 */
const groups=(ps,all)=>{const m=new Map(),seen=new Set();
  ps.forEach(p=>{const k=p.grp||((p.f.cat==='缺失'||p.f.stage)?'_'+p.id:null);if(!k)return;if(!m.has(k))m.set(k,[]);m.get(k).push(p);seen.add(p.id)});
  /* 只選到其中幾張時，把同一組其他照片也帶進來 */
  (all||[]).forEach(p=>{if(p.grp&&m.has(p.grp)&&!seen.has(p.id)){m.get(p.grp).push(p);seen.add(p.id)}});
  return [...m.values()].map(a=>{a.sort(asc);const st=s=>a.filter(p=>p.f.stage===s);
    const before=st('改善前')[0]||a.find(p=>!p.f.stage)||null,mid=st('改善中').pop()||null,after=st('改善後').pop()||null,base=before||mid||after||a[0];
    return {before,mid,after,f:base.f,t:base.t,desc:defDesc(base.f)}}).sort(asc)};

/* ---------- 五種樣式 ---------- */
const capRows=p=>[['日期',G.fDT(p.t)],['位置',pos(p.f)],['工項',p.f.item||''],['說明',desc(p.f),null,2]];
const capTxt=(p,no)=>no+'. '+G.fDT(p.t)+'\n位置：'+(pos(p.f)||'—')+'\n工項：'+(p.f.item||'—')+'\n說明：'+cut(desc(p.f)||'—',36);
const BUILD={
  a(ps,o){const n=o.per,L=[];
    for(let i=0,pi=0;i<ps.length;i+=n,pi++){const c=ps.slice(i,i+n);if(pi)L.push(BRK);L.push(...head(o,ps));
      if(n===1){const p=c[0],r=capRows(p);L.push(T([2.4,6.6,2.4,6.6],[{h:17.5,cells:[{img:p,ih:17.5,span:4}]},[lab('日期'),r[0][1],lab('位置'),r[1][1]],[lab('工項'),{t:r[2][1],span:3}],{h:1.4,cells:[lab('說明'),{t:r[3][1],span:3}]}]))}
      else if(n===2)c.forEach((p,j)=>{if(j)L.push(SP(.5));L.push(item(i+j+1,p,capRows(p),10.2))});
      else{const ih=n===4?8:5.4,sz=n===4?10:9;
        for(let j=0;j<c.length;j+=2){const pr=c.slice(j,j+2);if(j)L.push(SP(.3));
          L.push(T([9,9],[{h:ih,cells:[0,1].map(x=>pr[x]?{img:pr[x],ih}:'')},[0,1].map(x=>pr[x]?{t:capTxt(pr[x],i+j+x+1),sz,valign:'top'}:'')]))}}}
    return L},
  b(ps,o){const gs=groups(ps,o.all);if(!gs.length)return null;const L=head(o,ps);
    gs.forEach((g,i)=>{if(i)L.push(SP(.4));const ok=!!g.after,cs=[g.before,g.mid,g.after];
      L.push(T([6,6,6],[[{t:'No.'+(i+1)+'　位置：'+(pos(g.f)||'—'),span:2,b:1,shade:'F2F2F2'},{t:'改善狀態：'+(ok?'已改善':'待改善'),b:1,align:'center',color:ok?'1F7A4D':'C0261B',shade:'F2F2F2'}],
        ['改善前','改善中','改善後'].map(s=>({t:s,b:1,align:'center'})),
        {h:4.8,cells:cs.map(p=>p?{img:p,ih:4.8}:{t:'（未拍）',align:'center',color:'999999'})},
        cs.map(p=>({t:p?G.fDT(p.t):'',align:'center',sz:9,color:'555555'})),
        [{t:'缺失說明：'+(g.desc||'—'),span:3}]]))});
    return L},
  c(ps,o){const L=[];if(o.company)L.push(P(o.company,{sz:10,color:'555555'}));L.push(P(o.name,{sz:20,b:1,after:.3}));
    L.push(T([3,6,3,6],[[lab('工程名稱'),o.proj,lab('單　　號'),o.no],[lab('受文廠商'),o.contractor,lab('開單日期'),G.fDate(Date.now())],[lab('改善期限'),{t:(o.deadline||'').replace(/-/g,'/'),span:3,b:1,color:'C0261B'}]]));
    L.push(SP(.25),P('經查貴公司施作項目有下列缺失，請於改善期限內完成改善，並檢附改善後照片回覆。',{align:'left'}));
    ps.forEach((p,i)=>{L.push(SP(.3),item(i+1,p,[['位置',pos(p.f)],['缺失說明',defDesc(p.f),null,3],['拍攝時間',G.fDT(p.t)]],6.4))});
    L.push(SP(.5),sig(['開單人','廠商簽收','複查人']));return L},
  d(ps,o){const L=[];if(o.company)L.push(P(o.company,{sz:10,color:'555555'}));L.push(P(o.name,{sz:18,b:1,after:.3}));
    L.push(T([3,6,3,6],[[lab('工程名稱'),o.proj,lab('檢查日期'),span(ps)],[lab('檢 查 人'),o.by,lab('照片張數'),ps.length+' 張']]));
    ps.forEach((p,i)=>{const bad=isBad(p,o),f=p.f;L.push(SP(.3),item(i+1,p,[['檢查項目',[f.item,f.work].filter(Boolean).join(' ')],['位置',pos(f)],
      ['檢查結果',bad?'□ 合格　■ 不合格':'■ 合格　□ 不合格',{b:1,color:bad?'C0261B':'1F7A4D',act:p.id}],['備註',f.note,null,1.5],['日期',G.fDT(p.t)]],6.2))});
    L.push(SP(.5),sig(['檢查人','主任']));return L},
  e(ps,o){const L=head(o,ps),days=new Map();ps.forEach(p=>{const k=G.dkey(p.t);if(!days.has(k))days.set(k,[]);days.get(k).push(p)});
    [...days.values()].forEach((a,i)=>{if(i)L.push(SP(.5));const wx=most(a.map(p=>p.f.weather));
      L.push(T([18],[[{t:G.fD(a[0].t)+'　　天氣：'+(wx||'—')+'　　共 '+a.length+' 張',b:1,shade:'FCE9A6',sz:12}]],{keep:1}));
      for(let j=0;j<a.length;j+=2){const pr=a.slice(j,j+2);L.push(SP(.2),T([9,9],[{h:6.4,cells:[0,1].map(x=>pr[x]?{img:pr[x],ih:6.4}:'')},
        [0,1].map(x=>pr[x]?{t:G.fTime(pr[x].t)+'　'+(pos(pr[x].f)||'')+'\n'+cut([pr[x].f.item,desc(pr[x].f)].filter(Boolean).join('：')||'—',40),sz:10,valign:'top'}:'')]))}});
    return L}
};
const build=(sk,ps,o)=>{const L=BUILD[sk](ps,o);if(!L||!L.length)return null;L.forEach(fin);return {pages:paginate(L),footer:[o.proj,o.name].filter(Boolean).join('　')}};

/* ---------- 畫一頁（預覽與 PDF 共用）k = 每公分幾像素 ---------- */
const wrapT=(g,s,w)=>{const out=[];String(s??'').split('\n').forEach(par=>{let l='';for(const ch of par){if(l&&g.measureText(l+ch).width>w){out.push(l);l=ch}else l+=ch}out.push(l)});return out};
async function drawPage(pg,k,getImg,no,footer,font){
  const c=document.createElement('canvas');c.width=Math.round(PW*k);c.height=Math.round(PH*k);const g=c.getContext('2d'),acts=[];
  g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.textBaseline='middle';let y=MG;
  const fnt=(sz,b)=>(b?'700 ':'400 ')+(sz*PT*k).toFixed(1)+'px '+font;
  for(const b of pg){
    if(b.k==='p'){g.font=fnt(b.sz,b.b);g.fillStyle='#'+(b.color||'111111');g.textAlign=b.align;const x=b.align==='center'?PW/2:b.align==='right'?PW-MG:MG;
      wrapT(g,b.t,CW*k).forEach((s,i)=>g.fillText(s,x*k,(y+lh(b.sz)*(i+.5))*k))}
    else if(b.k==='t'){const x0=MG+(CW-b.w.reduce((a,v)=>a+v,0))/2;
      for(const r of tLayout(b)){const X=(x0+r.x)*k,Y=(y+r.y)*k,W=r.w*k,H=r.h*k,cl=r.c,pad=.15*k;
        if(cl.shade){g.fillStyle='#'+cl.shade;g.fillRect(X,Y,W,H)}
        if(cl.img){let im=null;try{im=await getImg(cl.img,Math.max(W,H))}catch(e){}
          if(im){const iw=im.naturalWidth||im.width,ih=im.naturalHeight||im.height,s=Math.min((W-pad*2)/iw,(H-pad*2)/ih);g.drawImage(im,X+(W-iw*s)/2,Y+(H-ih*s)/2,iw*s,ih*s);if(im._tmp)im.width=im.height=0}}
        else if(cl.t){const sz=cl.sz||FS,L=lh(sz)*k;g.font=fnt(sz,cl.b);const ls=wrapT(g,cl.t,W-pad*2),th=ls.length*L,va=cl.valign||'center';
          const ty=va==='top'?Y+pad:va==='bottom'?Y+H-pad-th:Y+(H-th)/2,al=cl.align||'left',tx=al==='center'?X+W/2:al==='right'?X+W-pad:X+pad;
          g.save();g.beginPath();g.rect(X,Y,W,H);g.clip();g.fillStyle='#'+(cl.color||'111111');g.textAlign=al;ls.forEach((s,i)=>g.fillText(s,tx,ty+L*(i+.5)));g.restore()}
        g.strokeStyle='#000';g.lineWidth=Math.max(1,k*.02);g.strokeRect(X,Y,W,H);
        if(cl.act)acts.push({id:cl.act,x:X/c.width,y:Y/c.height,w:W/c.width,h:H/c.height})}}
    y+=b.eh}
  if(footer){g.font=fnt(9);g.fillStyle='#555';g.textAlign='center';g.fillText(footer+'  第 '+no+' 頁',PW/2*k,(PH-.85)*k)}
  return {c,acts}}

/* ---------- 輸出 Word ---------- */
const PB='<w:p><w:pPr><w:pageBreakBefore/><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr></w:p>';
async function toDocx(R,o,prog){
  const need=new Map();   // 照片 → 最大格子（公分）
  R.pages.flat().forEach(b=>b.k==='t'&&b.rows.forEach(r=>cellsW(b,r).forEach(({c,w})=>{if(c.img){const n=need.get(c.img)||0;need.set(c.img,Math.max(n,w,c.ih||0))}})));
  const imgs=new Map();let i=0;
  for(const [p,cm] of need){prog&&prog(++i,need.size);const px=Math.round(Math.min(1600,Math.max(900,cm*95)));
    const cv=await G.renderPhoto(p,1600,{noWM:!o.wm});imgs.set(p.id,await G.jpeg(cv,px,.85));cv.width=cv.height=0}
  const D=G.docx.doc({margin:MG,size:FS,footer:R.footer,title:o.name});
  R.pages.forEach((pg,pi)=>{let prevT=false;if(pi)D.raw(PB);
    pg.forEach(b=>{
      if(b.k==='p'){D.p(b.t,{align:b.align,sz:b.sz,b:b.b,color:b.color,after:b.after/PT});prevT=false}
      else if(b.k==='sp'){D.space(b.eh/PT);prevT=false}
      else if(b.k==='t'){if(prevT)D.space(2);
        D.table(b.rows.map(r=>({h:r.h,cells:cellsW(b,r).map(({c,w})=>{const x={span:c.span,vmerge:c.vmerge,shade:c.shade,align:c.align,valign:c.valign,b:c.b,sz:c.sz,color:c.color};
          if(c.img){const j=imgs.get(c.img.id);x.c=[j?D.I(j,w-.3,(c.ih||5)-.3):D.P('')]}else x.t=c.t??'';return x})})),{widths:b.w});prevT=true}})});
  D.space(1);
  return D.blob()}

/* ---------- 輸出 PDF ---------- */
async function toPdf(R,o,prog){const pages=[],k=1240/PW;
  for(let i=0;i<R.pages.length;i++){prog&&prog(i+1,R.pages.length);
    const {c}=await drawPage(R.pages[i],k,async(p,px)=>{const cv=await G.renderPhoto(p,Math.min(1600,Math.round(px*1.2)),{noWM:!o.wm});cv._tmp=1;return cv},i+1,R.footer,G.FONTS.sans);
    pages.push({jpeg:await G.jpeg(c,1754,.85)});c.width=c.height=0}
  return G.pdf.make(pages)}

/* ---------- Excel 照片清單（每個案場一頁） ---------- */
async function toXlsx(ps){const by=new Map();ps.forEach(p=>{const k=p.pid||'';if(!by.has(k))by.set(k,[]);by.get(k).push(p)});
  return G.xlsx.make([...by].map(([pid,a])=>{const name=(G.proj(pid)||{}).name||a[0].f.project||'照片';
    return {name,title:name+'　照片清單',sub:'共 '+a.length+' 張　匯出時間：'+G.fDT(Date.now()),
      header:['編號','日期','時間','案場','棟別','區域','工項','工作內容','廠商','類別','狀態','地點','天氣','拍攝人','備註','檔名'],
      widths:[6,12,8,18,8,12,10,20,12,7,9,20,11,10,22,34],
      rows:a.map((p,i)=>{const f=p.f;return [i+1,G.fDate(p.t),G.fTime(p.t),name,f.building||'',f.area||'',f.item||'',f.work||'',f.contractor||'',f.cat||'',f.stage||'',f.loc||'',f.weather||'',f.by||'',f.note||'',(p.filename||G.photoName(p))]})}}))}

/* ---------- 預設值、單號 ---------- */
const nextNo=()=>{const d=ymd(Date.now()),s=G.LS.get('rptNo',{});return d+'-'+G.pad(s.d===d?s.n+1:1)};
const bumpNo=no=>{const m=/^(\d{8})-(\d+)$/.exec(no||'');if(m)G.LS.set('rptNo',{d:m[1],n:+m[2]})};
const ctxOf=(ps,cur)=>{const pids=[...new Set(ps.map(p=>p.pid))],P=(pids.length===1&&G.proj(pids[0]))||cur||{};return {proj:P.name||(ps[0]&&ps[0].f.project)||'',company:(G.comp(P.cid)||{}).name||''}};
const defaults=(sk,ps,ctx,all)=>({sk,name:sk==='d'?'自主檢查紀錄表':STY.find(s=>s.k===sk).n,proj:ctx.proj,company:ctx.company,wm:true,per:2,no:nextNo(),
  deadline:G.dkey(Date.now()+7*864e5),contractor:most(ps.map(p=>p.f.contractor)),by:most(ps.map(p=>p.f.by)),res:{},all});

/* 預覽用小圖 */
const PV=new Map();
const prevImg=async(p,wm)=>{const k=p.id+':'+(p.v||0)+':'+(wm?1:0);if(!PV.has(k)){if(PV.size>300)PV.delete(PV.keys().next().value);
  let u;if(wm)u=await G.thumb(p);else{const c=await G.renderPhoto(p,420,{noWM:true});u=c.toDataURL('image/jpeg',.78);c.width=c.height=0}PV.set(k,await G.loadImg(u))}return PV.get(k)};

/* 手機照片僅供本次報告，不寫入工地相機相簿或上傳。 */
function pickReportPhotos(cur,done){
  const i=document.createElement('input');
  i.type='file';i.accept='image/*';i.multiple=true;
  i.style.display='none';document.body.appendChild(i);
  i.oncancel=()=>i.remove();
  i.onchange=async()=>{const files=[...i.files];i.remove();if(!files.length)return;
    const ps=[];let bad=0;
    try{
      for(const [n,file] of files.entries()){
        G.busy('讀取手機照片 '+(n+1)+'／'+files.length);
        try{
          if(file.type&&!file.type.startsWith('image/'))throw new Error('not an image');
          const t=(await G.exifTime(file))||file.lastModified||Date.now();
          const blob=await G.shrink(file,1800);
          ps.push({id:G.uid(),blob,t,pid:cur.id,f:{project:cur.name||''},nowm:true,phone:true,filename:file.name});
        }catch(e){bad++}
      }
    }finally{G.busy(false)}
    if(bad)G.toast((ps.length?'已加入 '+ps.length+' 張，':'')+bad+' 張讀不到，請改選 JPG 或 PNG');
    if(ps.length)await done(ps.sort(asc));
  };
  i.click();
}

/* ---------- 報告設定＋預覽畫面 ---------- */
function openRep(sk,ps,ctx,all,mode){
  const S=STY.find(s=>s.k===sk),o=defaults(sk,ps,ctx,all),pdf=mode==='pdf';
  const project=G.cur()||{};
  // Imported photos have no site tags. In the comparison template, let the user assign them.
  ps=ps.map(p=>p.phone?{...p,f:{...p.f}}:p);
  let serial=0;
  const assign=photos=>photos.filter(p=>p.phone).forEach(p=>{
    if(sk==='b'&&!p.grp){p.rGroup=++serial;p.grp='phone-report-'+p.id;p.f.stage='改善前'}
  });
  assign(ps);
  const stages=['改善前','改善中','改善後'];
  const stageConflict=()=>{const used=new Set();
    return ps.filter(p=>p.phone).some(p=>{const k=p.grp+':'+p.f.stage;if(used.has(k))return true;used.add(k);return false})};
  if(!build(sk,ps,o)&&sk!=='b')return G.toast('沒有可用的照片');
  const F=G.full(pdf?'PDF 報告':S.n),inp=(k,l,type='text')=>'<label class="l">'+l+'</label><input type="'+type+'" data-k="'+k+'" value="'+E(o[k])+'">';
  F.body.innerHTML='<div class="card"><button type="button" class="btn line full" data-r-phone>從手機相簿加入照片</button><div data-r-stage></div></div>'+
    '<div class="card">'+inp('name','報告名稱')+inp('proj','工程名稱')+
    '<label class="l">照片含浮水印</label><div class="seg" data-seg="wm"><button type="button" data-v="1" class="on">含浮水印</button><button type="button" data-v="0">不含（原圖）</button></div>'+
    (sk==='a'?'<label class="l">每頁幾張照片</label><div class="seg" data-seg="per">'+[1,2,4,6].map(n=>'<button type="button" data-v="'+n+'" class="'+(n===o.per?'on':'')+'">'+n+' 張</button>').join('')+'</div>':'')+
    (sk==='c'?inp('contractor','受文廠商')+'<div class="g2"><div>'+inp('no','單號')+'</div><div>'+inp('deadline','改善期限','date')+'</div></div>':'')+
    (sk==='d'?inp('by','檢查人'):'')+'</div>'+
    (sk==='d'?'<p class="note">在下面預覽中，<b>點「檢查結果」那一格</b>就能切換 合格／不合格。</p>':'')+
    '<div class="row sb"><h3 style="margin:0">預覽</h3><span class="pill" id="rpN"></span></div><p class="hint" style="margin:0 0 10px">大約的樣子，實際以 Word／PDF 為準</p>'+
    '<div id="rpPrev"></div>'+
    '<div class="rp-bar"><button type="button" class="btn pri" data-x="main">'+(pdf?G.IC.pdf+'匯出 PDF':G.IC.word+'匯出 Word')+'</button><button type="button" class="btn line" data-x="alt">'+(pdf?'改存 Word':'改存 PDF')+'</button></div>';
  const prev=F.body.querySelector('#rpPrev'),nEl=F.body.querySelector('#rpN');let tok=0,tm=0;
  const refresh=async()=>{const my=++tok,conflict=sk==='b'&&stageConflict(),R=conflict?null:build(sk,ps,o);
    if(!R){prev.innerHTML='<p class="empty">'+(conflict?'同一組的改善階段不能重複，請調整後再匯出。':'沒有缺失照片，可從手機相簿加入。')+'</p>';nEl.textContent='';return}
    const n=R.pages.length,lim=Math.min(n,MAXPV);nEl.textContent='共 '+n+' 頁・'+ps.length+' 張照片';
    prev.innerHTML=Array.from({length:lim},(_,i)=>'<div class="rp-pg" data-i="'+i+'"><span>第 '+(i+1)+' 頁　產生中…</span></div>').join('')+(n>lim?'<p class="hint">預覽只顯示前 '+lim+' 頁，匯出時會包含全部 '+n+' 頁。</p>':'');
    for(let i=0;i<lim;i++){if(my!==tok)return;let r;try{r=await drawPage(R.pages[i],40,p=>prevImg(p,o.wm),i+1,R.footer,G.FONTS.kai)}catch(e){console.error(e);continue}
      if(my!==tok){r.c.width=0;return}const box=prev.querySelector('[data-i="'+i+'"]');if(!box)return;
      const im=new Image();im.alt='第 '+(i+1)+' 頁';im.src=r.c.toDataURL('image/jpeg',.82);r.c.width=r.c.height=0;box.innerHTML='';box.appendChild(im);box._acts=r.acts}};
  F.body.querySelectorAll('input[data-k]').forEach(i=>i.oninput=()=>{o[i.dataset.k]=i.value;clearTimeout(tm);tm=setTimeout(refresh,700)});
  F.body.querySelectorAll('[data-seg]').forEach(sg=>sg.onclick=e=>{const b=e.target.closest('button');if(!b)return;sg.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));
    const k=sg.dataset.seg;o[k]=k==='wm'?b.dataset.v==='1':+b.dataset.v;refresh()});
  prev.onclick=e=>{const box=e.target.closest('.rp-pg');if(!box||!box._acts)return;const r=box.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
    const a=box._acts.find(a=>x>=a.x&&x<=a.x+a.w&&y>=a.y&&y<=a.y+a.h);if(!a)return;const p=ps.find(p=>p.id===a.id);if(!p)return;
    o.res[p.id]=!isBad(p,o);G.toast('第 '+(ps.indexOf(p)+1)+' 張改為：'+(o.res[p.id]?'不合格':'合格'));refresh()};
  const exp=async fmt=>{if(sk==='b'&&stageConflict())return G.toast('請先調整重複的改善階段');
    const R=build(sk,ps,o);if(!R)return G.toast('沒有可以匯出的照片');
    try{G.busy('準備中…');const blob=fmt==='pdf'?await toPdf(R,o,(i,n)=>G.busy('製作 PDF　第 '+i+'/'+n+' 頁')):await toDocx(R,o,(i,n)=>G.busy('處理照片 '+i+'/'+n));
      G.busy('存檔中…');const fn=G.safeName((o.proj||'工程')+'_'+(o.name||'報告')+'_'+ymd(Date.now()))+(fmt==='pdf'?'.pdf':'.docx');G.busy(false);
      await G.out(blob,fn);if(sk==='c'){bumpNo(o.no)}G.toast('已匯出：'+fn)}
    catch(e){G.busy(false);console.error(e);G.toast('匯出失敗：'+e.message)}};
  F.body.querySelector('[data-x=main]').onclick=()=>exp(pdf?'pdf':'docx');
  F.body.querySelector('[data-x=alt]').onclick=()=>exp(pdf?'docx':'pdf');
  const stageBox=F.body.querySelector('[data-r-stage]');
  const showStages=()=>{if(sk!=='b')return;
    const phones=ps.filter(p=>p.phone),options=phones.slice().sort((a,b)=>a.rGroup-b.rGroup);
    stageBox.innerHTML=phones.length?'<p class="hint">同一缺失請選相同組別，再選改善階段。</p>'+phones.map(p=>
      '<div class="rp-stage" data-id="'+p.id+'"><img alt=""><div><div class="hint">'+E(p.filename)+'</div><div class="g2">'+
      '<select aria-label="缺失組別">'+options.map(g=>'<option value="phone-report-'+g.id+'" '+(('phone-report-'+g.id)===p.grp?'selected':'')+'>第 '+g.rGroup+' 組</option>').join('')+'</select>'+
      '<select aria-label="改善階段">'+stages.map(v=>'<option '+(v===p.f.stage?'selected':'')+'>'+v+'</option>').join('')+'</select></div></div></div>').join(''):'';
    phones.forEach(p=>{const row=stageBox.querySelector('[data-id="'+p.id+'"]'),[group,stage]=row.querySelectorAll('select');
      group.onchange=()=>{p.grp=group.value;refresh()};stage.onchange=()=>{p.f.stage=stage.value;refresh()};
      G.thumb(p).then(src=>{row.querySelector('img').src=src}).catch(()=>{})});
  };
  F.body.querySelector('[data-r-phone]').onclick=()=>pickReportPhotos(project,photos=>{
    if(!F.body.isConnected)return;
    assign(photos);ps=[...ps,...photos].sort(asc);showStages();refresh();
  });
  showStages();refresh()}

/* ---------- 整個案場打包 ---------- */
async function pack(P,all){
  const ps=all.filter(p=>p.pid===P.id).sort(asc);if(!ps.length)return G.toast('這個案場還沒有照片');
  if(!await G.ask('打包「'+P.name+'」全部 '+ps.length+' 張照片？','開始打包','內容：照片（依類別分資料夾、含浮水印）、照片清單 Excel、施工照片紀錄表 Word。照片多會比較久，請不要關掉畫面。'))return;
  try{const files=[],used=new Set();
    for(let i=0;i<ps.length;i++){const p=ps[i];G.busy('處理照片 '+(i+1)+'/'+ps.length);
      let nm='照片/'+G.safeName(p.f.cat||'其他')+'/'+G.photoName(p),n=2;while(used.has(nm))nm=nm.replace(/(_\d+)?\.jpg$/,'_'+(n++)+'.jpg');used.add(nm);
      files.push({name:nm,data:await G.u8(await G.photoJpeg(p,2400))})}
    G.busy('製作照片清單…');files.push({name:'照片清單.xlsx',data:await G.u8(await toXlsx(ps))});
    const o=defaults('a',ps,ctxOf(ps,P),all);o.proj=P.name;
    files.push({name:'施工照片紀錄表.docx',data:await G.u8(await toDocx(build('a',ps,o),o,(i,n)=>G.busy('製作 Word　照片 '+i+'/'+n)))});
    G.busy('壓縮打包中…');const z=await G.zip.make(files);G.busy(false);
    G.download(z,G.safeName(P.name+'_打包_'+ymd(Date.now()))+'.zip');G.toast('打包完成')}
  catch(e){G.busy(false);console.error(e);G.toast('打包失敗：'+e.message)}}

/* ---------- 報告分頁 ---------- */
const st={src:'proj',dq:'all',from:'',to:'',cats:[],ids:[]};
const DQ=[['all','全部日期'],['today','今天'],['7','最近 7 天'],['month','這個月'],['custom','自己選']];
const range=()=>{const n=Date.now(),td=G.dkey(n);return st.dq==='today'?[td,td]:st.dq==='7'?[G.dkey(n-6*864e5),td]:st.dq==='month'?[G.mkey(n)+'-01',td]:st.dq==='custom'?[st.from,st.to]:['','']};
const sel=(all,cur)=>{let a;
  if(st.src==='pick'){const s=new Set(st.ids);a=all.filter(p=>s.has(p.id))}
  else{const [f,t]=range();a=all.filter(p=>(st.src==='all'||p.pid===cur.id)&&(!f||G.dkey(p.t)>=f)&&(!t||G.dkey(p.t)<=t)&&(!st.cats.length||st.cats.includes(p.f.cat)))}
  return a.slice().sort(asc)};

G.page('report',async(el,arg)=>{
  if(arg&&Array.isArray(arg.ids)&&arg.ids.length){st.ids=[...arg.ids];st.src='pick'}
  const all=await G.photos(),cur=G.cur()||{};
  const draw=()=>{const ps=sel(all,cur);
    const srcs=[['proj','目前案場'],['all','全部案場'],...(st.ids.length?[['pick','相簿選的']]:[])];
    const tile=(k,ic,t,s)=>'<button type="button" class="tile" data-o="'+k+'">'+ic+t+'<small>'+s+'</small></button>';
    el.innerHTML='<h2>報告</h2>'+
      '<div class="card"><h3>① 用哪些照片？</h3><div class="seg" id="rSrc">'+srcs.map(([v,l])=>'<button type="button" data-v="'+v+'" class="'+(st.src===v?'on':'')+'">'+l+'</button>').join('')+'</div>'+
      (st.src==='pick'?'<p class="hint">用相簿裡勾選的 '+st.ids.length+' 張照片</p>':
        (st.src==='proj'?'<p class="hint">目前案場：'+E(cur.name||'')+'</p>':'')+
        '<label class="l">日期</label><div class="chips" id="rDq">'+DQ.map(([v,l])=>'<button type="button" class="chip'+(st.dq===v?' on':'')+'" data-v="'+v+'">'+l+'</button>').join('')+'</div>'+
        (st.dq==='custom'?'<div class="g2" style="margin-top:8px"><div><label class="l">從</label><input type="date" id="rF" value="'+E(st.from)+'"></div><div><label class="l">到</label><input type="date" id="rT" value="'+E(st.to)+'"></div></div>':'')+
        '<label class="l">類別（可複選，都不選＝全部）</label><div class="chips" id="rCat">'+G.CATS.map(c=>'<button type="button" class="chip'+(st.cats.includes(c)?' on':'')+'" data-v="'+c+'">'+c+'</button>').join('')+'</div>')+
      '<div class="rp-sum"><b class="rp-cnt">'+ps.length+'</b> 張照片'+(ps.length?'<span class="hint" style="margin:0">　'+span(ps)+'</span>':'')+'</div>'+
      '<div class="rp-th" id="rTh"></div>'+(ps.length?'':'<p class="hint">沒有符合條件的照片，請換個日期或類別。</p>')+'</div>'+
      '<div class="card"><h3>② 做成什麼？</h3>'+
        '<button type="button" class="btn line full" id="rPhone" style="margin-bottom:10px">從手機相簿選照片</button><div class="g2">'+
        STY.map(s=>tile(s.k,G.IC.word,s.n,s.d)).join('')+
        tile('pdf',G.IC.pdf,'PDF 報告','每頁 1／2／4／6 張')+tile('xlsx',G.IC.excel,'Excel 照片清單','每張照片一列')+
      '</div><button type="button" class="btn dark full" data-o="pack" style="margin-top:10px">'+G.IC.folder+'整個案場打包匯出</button>'+
      '<p class="hint">打包「'+E(cur.name||'')+'」全部照片＋清單＋報告成一個 zip（不受上面條件影響）</p></div>';
    G.$('#rSrc',el).onclick=e=>{const b=e.target.closest('button');if(b){st.src=b.dataset.v;draw()}};
    const dq=G.$('#rDq',el);if(dq)dq.onclick=e=>{const b=e.target.closest('button');if(!b)return;st.dq=b.dataset.v;
      if(st.dq==='custom'&&!st.from){st.from=st.to=G.dkey(Date.now())}draw()};
    const cat=G.$('#rCat',el);if(cat)cat.onclick=e=>{const b=e.target.closest('button');if(!b)return;const v=b.dataset.v;st.cats=st.cats.includes(v)?st.cats.filter(x=>x!==v):[...st.cats,v];draw()};
    ['rF','rT'].forEach(id=>{const i=G.$('#'+id,el);if(i)i.onchange=()=>{st[id==='rF'?'from':'to']=i.value;draw()}});
    const use=async(k,ps)=>{const ctx=ctxOf(ps,cur);
      if(k==='xlsx'){try{G.busy('製作 Excel…');const x=await toXlsx(ps);G.busy(false);const fn=G.safeName((ctx.proj||'照片')+'_照片清單_'+ymd(Date.now()))+'.xlsx';await G.out(x,fn);G.toast('已匯出：'+fn)}catch(e){G.busy(false);G.toast('匯出失敗：'+e.message)}return}
      openRep(k==='pdf'?'a':k,ps,ctx,all,k==='pdf'?'pdf':'word')};
    const formats=[...STY.map(({k,n})=>[k,n]),['pdf','PDF 報告'],['xlsx','Excel 照片清單']];
    const phone=k=>pickReportPhotos(cur,async chosen=>{
      if(G.tab!=='report')return;
      const type=k||await G.pick('選擇報告格式',formats);
      if(type&&G.tab==='report')await use(type,chosen);
    });
    G.$('#rPhone',el).onclick=()=>phone();
    G.$$('[data-o]',el).forEach(b=>b.onclick=()=>{const k=b.dataset.o;
      if(k==='pack')return pack(cur,all);
      if(!ps.length||k==='xlsx')return ps.length&&k==='xlsx'
        ?G.pick('Excel 要用哪些照片？',[['current','目前選取的照片'],['phone','從手機相簿選照片']],'current').then(v=>v==='current'?use(k,ps):v==='phone'?phone(k):null)
        :phone(k);
      return use(k,ps);
    });
    /* 縮圖 */
    const th=G.$('#rTh',el),show=ps.slice(0,6);th.innerHTML=show.map(()=>'<img alt="">').join('')+(ps.length>6?'<span class="rp-more">+'+(ps.length-6)+'</span>':'');
    (async()=>{const ims=th.querySelectorAll('img');for(let i=0;i<show.length;i++){try{ims[i].src=await G.thumb(show[i])}catch(e){}}})()};
  draw();
});

G.report={open:ids=>G.go('report',{ids:ids||[]}),xlsx:toXlsx,pack,
  /* 給別的模組用：直接產生某種樣式的 Word Blob */
  async docx(sk,ps,opt={}){ps=ps.slice().sort(asc);const all=await G.photos(),o={...defaults(sk,ps,ctxOf(ps,G.cur()),all),...opt},R=build(sk,ps,o);return R?toDocx(R,o):null}};

G.css(`
#pg-report .tile svg{width:34px;height:34px}
.rp-sum{margin-top:14px;font-size:17px;display:flex;align-items:baseline;flex-wrap:wrap;gap:4px}
.rp-cnt{font-size:30px;font-weight:900;color:var(--ink)}
.rp-th{display:flex;gap:6px;margin-top:8px;align-items:center}
.rp-th img{width:48px;height:48px;object-fit:cover;border-radius:8px;background:var(--line)}
.rp-more{font-size:15px;color:var(--sub);font-weight:700;padding-left:4px}
.rp-pg{width:100%;max-width:560px;aspect-ratio:210/297;margin:0 auto 14px;background:#fff;border:1px solid var(--line);border-radius:6px;box-shadow:0 2px 12px rgba(0,0,0,.14);display:grid;place-items:center;color:#888;font-size:15px;overflow:hidden;cursor:pointer}
.rp-pg img{width:100%;height:100%;display:block}
.rp-bar{position:sticky;bottom:0;z-index:2;display:grid;grid-template-columns:2fr 1fr;gap:10px;padding:12px 0 calc(6px + env(safe-area-inset-bottom));background:var(--bg);border-top:1px solid var(--line)}
.rp-bar .btn{font-size:19px}
.rp-stage{display:grid;grid-template-columns:46px minmax(0,1fr);gap:8px;align-items:center;margin-top:8px}
.rp-stage img{width:46px;height:46px;object-fit:cover;border-radius:6px}
.rp-stage select{min-width:0;width:100%}
`);
})();
