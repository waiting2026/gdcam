/* 工地相機 V2：文件掃描
   G.scan.open(docId?)        → 開啟掃描／編輯文件（全螢幕）
   G.scan.renderList(el)      → 文件清單（含「掃描新文件」按鈕）
   資料：store 'd' {id,t,pid,name,pages:[Blob jpeg]}
   G.scan._m                  → 純數學（四角偵測、透視轉正、濾鏡），給測試用          */
'use strict';
(()=>{
const G=window.G;
const tick=()=>new Promise(r=>setTimeout(r,0));
const A4=Math.SQRT2;
const SRC_MAX=2400,OUT_MAX=2000,DET_MAX=400;

/* ================= 純數學 ================= */
/* 高斯消去（部分選主元），A n×n、b n → x 或 null */
function solve(A,b){
  const n=b.length,M=A.map((r,i)=>[...r,b[i]]);
  for(let c=0;c<n;c++){
    let p=c;for(let r=c+1;r<n;r++)if(Math.abs(M[r][c])>Math.abs(M[p][c]))p=r;
    if(Math.abs(M[p][c])<1e-10)return null;
    if(p!==c){const t=M[c];M[c]=M[p];M[p]=t}
    for(let r=0;r<n;r++){if(r===c)continue;const f=M[r][c]/M[c][c];if(f)for(let k=c;k<=n;k++)M[r][k]-=f*M[c][k]}
  }
  return M.map((r,i)=>r[n]/r[i]);
}
/* 4 點對應 → 3×3 單應矩陣（列優先 9 個數），把 src 點映到 dst 點 */
function homography(src,dst){
  /* 先把座標正規化（平移＋縮放），數值比較穩 */
  const norm=P=>{const cx=P.reduce((a,p)=>a+p[0],0)/4,cy=P.reduce((a,p)=>a+p[1],0)/4;
    const s=Math.SQRT2/Math.max(1e-9,P.reduce((a,p)=>a+Math.hypot(p[0]-cx,p[1]-cy),0)/4);
    return {T:[s,0,-s*cx,0,s,-s*cy,0,0,1],P:P.map(p=>[(p[0]-cx)*s,(p[1]-cy)*s])}};
  const a=norm(src),b=norm(dst),A=[],B=[];
  for(let i=0;i<4;i++){const [x,y]=a.P[i],[u,v]=b.P[i];
    A.push([x,y,1,0,0,0,-x*u,-y*u]);B.push(u);
    A.push([0,0,0,x,y,1,-x*v,-y*v]);B.push(v)}
  const h=solve(A,B);if(!h)return null;
  /* H = Tb⁻¹ · Hn · Ta */
  const Hn=[...h,1],Ta=a.T,Tb=b.T,sb=Tb[0];
  const Tbi=[1/sb,0,-Tb[2]/sb,0,1/sb,-Tb[5]/sb,0,0,1];
  const H=mul(Tbi,mul(Hn,Ta));
  if(!H.every(Number.isFinite)||Math.abs(H[8])<1e-15)return null;
  return H.map(x=>x/H[8]);
}
function mul(a,b){const r=new Array(9);for(let i=0;i<3;i++)for(let j=0;j<3;j++)r[i*3+j]=a[i*3]*b[j]+a[i*3+1]*b[3+j]+a[i*3+2]*b[6+j];return r}
function applyH(h,x,y){const w=h[6]*x+h[7]*y+h[8];return [(h[0]*x+h[1]*y+h[2])/w,(h[3]*x+h[4]*y+h[5])/w]}

/* 四角是否為凸四邊形（順時針或逆時針都可） */
function convex(q){let s=0;for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4],c=q[(i+2)%4];const z=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);if(Math.abs(z)<1e-6)return false;if(!s)s=Math.sign(z);else if(Math.sign(z)!==s)return false}return true}

/* 輸出大小：依邊長，接近 A4 就對齊 A4 比例，最長邊 ≤ max */
function outSize(q,max=OUT_MAX,min=1000){
  const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const w=Math.max(d(q[0],q[1]),d(q[3],q[2])),h=Math.max(d(q[0],q[3]),d(q[1],q[2]));
  if(w<8||h<8)return null;
  let r=h/w;if(Math.abs(r/A4-1)<.12)r=A4;else if(Math.abs(r*A4-1)<.12)r=1/A4;
  const L=Math.round(Math.min(max,Math.max(min,Math.max(w,h))));
  return r>=1?{w:Math.max(1,Math.round(L/r)),h:L}:{w:L,h:Math.max(1,Math.round(L*r))};
}

/* 透視轉正：src {data(RGBA),width,height}、q 四角 [TL,TR,BR,BL]（src 像素座標）→ {data,width,height}
   反向映射＋雙線性取樣，每 48 列讓出一次主執行緒 */
async function warp(src,q,ow,oh,prog){
  const h=homography([[0,0],[ow,0],[ow,oh],[0,oh]],q);if(!h)return null;
  const S=src.data,SW=src.width,SH=src.height,out=new Uint8ClampedArray(ow*oh*4),mx=SW-1,my=SH-1;
  for(let v=0;v<oh;v++){
    const yy=v+.5;let X=h[0]*.5+h[1]*yy+h[2],Y=h[3]*.5+h[4]*yy+h[5],Wd=h[6]*.5+h[7]*yy+h[8];
    let o=v*ow*4;
    for(let u=0;u<ow;u++,o+=4){
      let sx=X/Wd-.5,sy=Y/Wd-.5;X+=h[0];Y+=h[3];Wd+=h[6];
      if(sx<0)sx=0;else if(sx>mx)sx=mx;if(sy<0)sy=0;else if(sy>my)sy=my;
      const x0=sx|0,y0=sy|0,x1=x0<mx?x0+1:x0,y1=y0<my?y0+1:y0,fx=sx-x0,fy=sy-y0;
      const i00=(y0*SW+x0)*4,i10=(y0*SW+x1)*4,i01=(y1*SW+x0)*4,i11=(y1*SW+x1)*4;
      const w00=(1-fx)*(1-fy),w10=fx*(1-fy),w01=(1-fx)*fy,w11=fx*fy;
      out[o]=S[i00]*w00+S[i10]*w10+S[i01]*w01+S[i11]*w11;
      out[o+1]=S[i00+1]*w00+S[i10+1]*w10+S[i01+1]*w01+S[i11+1]*w11;
      out[o+2]=S[i00+2]*w00+S[i10+2]*w10+S[i01+2]*w01+S[i11+2]*w11;
      out[o+3]=255;
    }
    if(v%48===47){prog&&prog(v/oh);await tick()}
  }
  return {data:out,width:ow,height:oh};
}

/* 灰階 */
function grayOf(img){const d=img.data,n=img.width*img.height,g=new Uint8Array(n);for(let i=0,j=0;i<n;i++,j+=4)g[i]=(d[j]*77+d[j+1]*150+d[j+2]*29)>>8;return g}
/* 方框模糊（半徑 r，水平＋垂直兩次） */
function boxBlur(g,w,h,r){
  const t=new Uint8Array(g.length),o=new Uint8Array(g.length),k=2*r+1;
  for(let y=0;y<h;y++){let s=0;const b=y*w;for(let x=-r;x<=r;x++)s+=g[b+Math.min(w-1,Math.max(0,x))];
    for(let x=0;x<w;x++){t[b+x]=s/k;s+=g[b+Math.min(w-1,x+r+1)]-g[b+Math.max(0,x-r)]}}
  for(let x=0;x<w;x++){let s=0;for(let y=-r;y<=r;y++)s+=t[Math.min(h-1,Math.max(0,y))*w+x];
    for(let y=0;y<h;y++){o[y*w+x]=s/k;s+=t[Math.min(h-1,y+r+1)*w+x]-t[Math.max(0,y-r)*w+x]}}
  return o;
}
/* Otsu 門檻 */
function otsu(g){
  const hist=new Float64Array(256);for(let i=0;i<g.length;i++)hist[g[i]]++;
  const n=g.length;let sum=0;for(let i=0;i<256;i++)sum+=i*hist[i];
  let sB=0,wB=0,best=-1,T=128;
  for(let t=0;t<256;t++){wB+=hist[t];if(!wB)continue;const wF=n-wB;if(!wF)break;sB+=t*hist[t];
    const mB=sB/wB,mF=(sum-sB)/wF,v=wB*wF*(mB-mF)*(mB-mF);if(v>best){best=v;T=t}}
  return T;
}
/* 二值遮罩形態學：m 0/1；dilate=true 膨脹（窗內有 1 就 1），否則侵蝕（窗內全 1 才 1）；方形窗、可分離 */
function morph(m,w,h,r,dilate){
  const t=new Uint8Array(m.length),o=new Uint8Array(m.length),k=2*r+1,need=dilate?1:k;
  for(let y=0;y<h;y++){const b=y*w;let s=0;for(let x=-r;x<=r;x++)s+=(x<0||x>=w)?(dilate?0:1):m[b+x];
    for(let x=0;x<w;x++){t[b+x]=s>=need?1:0;const a=x+r+1,d=x-r;s+=((a>=w)?(dilate?0:1):m[b+a])-((d<0)?(dilate?0:1):m[b+d])}}
  for(let x=0;x<w;x++){let s=0;for(let y=-r;y<=r;y++)s+=(y<0||y>=h)?(dilate?0:1):t[y*w+x];
    for(let y=0;y<h;y++){o[y*w+x]=s>=need?1:0;const a=y+r+1,d=y-r;s+=((a>=h)?(dilate?0:1):t[a*w+x])-((d<0)?(dilate?0:1):t[d*w+x])}}
  return o;
}
function closeMask(g,w,h,T,r){const m=new Uint8Array(g.length);for(let i=0;i<g.length;i++)m[i]=g[i]>T?1:0;return morph(morph(m,w,h,r,true),w,h,r,false)}
/* 找文件四角：img {data,width,height}（建議 ≤400px）→ [TL,TR,BR,BL] 或 null */
function detect(img){
  const w=img.width,h=img.height,n=w*h;
  const g=boxBlur(grayOf(img),w,h,Math.max(1,Math.round(Math.max(w,h)/130)));
  const T=otsu(g);
  /* 前景（亮）的對比要夠，不然當作偵測失敗 */
  let sA=0,cA=0,sB=0,cB=0;for(let i=0;i<n;i++){if(g[i]>T){sA+=g[i];cA++}else{sB+=g[i];cB++}}
  if(!cA||!cB||sA/cA-sB/cB<25)return null;
  /* 亮區做「閉合」（先膨脹再侵蝕），把文件上的表格線、字跡補起來，免得紙被切成好幾塊 */
  const fg=closeMask(g,w,h,T,Math.max(2,Math.round(Math.max(w,h)/80)));
  const lab=new Uint8Array(n),stack=new Int32Array(n);let best=null;
  for(let s=0;s<n;s++){
    if(lab[s]||!fg[s])continue;
    let sp=0,area=0,mnS=1e9,mxS=-1e9,mnD=1e9,mxD=-1e9,pTL=null,pBR=null,pTR=null,pBL=null;
    stack[sp++]=s;lab[s]=1;
    while(sp){const p=stack[--sp],x=p%w,y=(p-x)/w;area++;
      const S=x+y,D=x-y;
      if(S<mnS){mnS=S;pTL=[x,y]}if(S>mxS){mxS=S;pBR=[x,y]}if(D>mxD){mxD=D;pTR=[x,y]}if(D<mnD){mnD=D;pBL=[x,y]}
      if(x>0&&!lab[p-1]&&fg[p-1]){lab[p-1]=1;stack[sp++]=p-1}
      if(x<w-1&&!lab[p+1]&&fg[p+1]){lab[p+1]=1;stack[sp++]=p+1}
      if(y>0&&!lab[p-w]&&fg[p-w]){lab[p-w]=1;stack[sp++]=p-w}
      if(y<h-1&&!lab[p+w]&&fg[p+w]){lab[p+w]=1;stack[sp++]=p+w}}
    if(!best||area>best.area)best={area,q:[pTL,pTR,pBR,pBL]};
  }
  if(!best||best.area<n*.08||best.area>n*.97)return null;
  /* 像素中心 → 外緣 */
  const q=best.q.map(([x,y],i)=>[x+(i===1||i===2?1:0),y+(i>=2?1:0)]);
  if(!convex(q))return null;
  /* 四邊形面積至少要有影像的 8% */
  let A=0;for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4];A+=a[0]*b[1]-b[0]*a[1]}
  if(Math.abs(A)/2<n*.08)return null;
  return q;
}
const inset=(w,h,f=.05)=>[[w*f,h*f],[w*(1-f),h*f],[w*(1-f),h*(1-f)],[w*f,h*(1-f)]];

/* 濾鏡：mode 'color' | 'bw' | 'gray' → 新的 {data,width,height} */
function filter(img,mode){
  if(mode==='color'||!mode)return img;
  const w=img.width,h=img.height,n=w*h,g=grayOf(img),out=new Uint8ClampedArray(n*4);
  if(mode==='gray'){
    /* 自動色階：1%～99% 拉開 */
    const hist=new Uint32Array(256);for(let i=0;i<n;i++)hist[g[i]]++;
    let lo=0,hi=255,c=0;for(;lo<255;lo++){c+=hist[lo];if(c>n*.01)break}c=0;for(;hi>0;hi--){c+=hist[hi];if(c>n*.01)break}
    if(hi-lo<20){lo=0;hi=255}const k=255/(hi-lo);
    for(let i=0,j=0;i<n;i++,j+=4){const v=(g[i]-lo)*k;out[j]=out[j+1]=out[j+2]=v;out[j+3]=255}
  }else{
    /* 黑白文件：跟周圍平均比，暗 12% 以上就是字（積分圖算區域平均），邊緣保留一點灰階較好看 */
    const W1=w+1,I=new Uint32Array(W1*(h+1));
    for(let y=0;y<h;y++){let row=0;for(let x=0;x<w;x++){row+=g[y*w+x];I[(y+1)*W1+x+1]=I[y*W1+x+1]+row}}
    const r=Math.max(8,Math.round(Math.max(w,h)/40));
    for(let y=0;y<h;y++){const y0=Math.max(0,y-r),y1=Math.min(h,y+r+1);
      for(let x=0;x<w;x++){const x0=Math.max(0,x-r),x1=Math.min(w,x+r+1);
        const m=(I[y1*W1+x1]-I[y0*W1+x1]-I[y1*W1+x0]+I[y0*W1+x0])/((x1-x0)*(y1-y0));
        const t=m*.88,v=g[y*w+x],j=(y*w+x)*4;
        const o=v>=t+10?255:v<=t-10?0:(v-t+10)*12.75;
        out[j]=out[j+1]=out[j+2]=o;out[j+3]=255}}
  }
  return {data:out,width:w,height:h};
}
/* 順時針轉 90° */
function rot90(img){const w=img.width,h=img.height,s=new Uint32Array(img.data.buffer,img.data.byteOffset,w*h),d=new Uint8ClampedArray(w*h*4),o=new Uint32Array(d.buffer);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)o[x*h+(h-1-y)]=s[y*w+x];return {data:d,width:h,height:w}}

/* ================= 瀏覽器工具 ================= */
const imgData=(c)=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height);return {data:d.data,width:d.width,height:d.height}};
const toCanvas=(img,c=document.createElement('canvas'))=>{c.width=img.width;c.height=img.height;c.getContext('2d').putImageData(new ImageData(img.data,img.width,img.height),0,0);return c};
const scaled=(im,max)=>{const W=im.naturalWidth||im.width,H=im.naturalHeight||im.height,s=Math.min(1,max/Math.max(W,H)),c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(W*s));c.height=Math.max(1,Math.round(H*s));c.getContext('2d').drawImage(im,0,0,c.width,c.height);return c};
async function rotBlob(b){const im=await G.blobImg(b),c=document.createElement('canvas');c.width=im.naturalHeight;c.height=im.naturalWidth;
  const g=c.getContext('2d');g.translate(c.width,0);g.rotate(Math.PI/2);g.drawImage(im,0,0);return G.canvasBlob(c,.9)}
/* 選照片（一定要在按鈕的 click 裡同步呼叫） */
function pickFiles(cam){return new Promise(res=>{const i=document.createElement('input');i.type='file';i.accept='image/*';if(cam)i.setAttribute('capture','environment');else i.multiple=true;
  i.style.display='none';document.body.appendChild(i);let done=false;const fin=v=>{if(done)return;done=true;i.remove();res(v)};
  i.onchange=()=>fin([...(i.files||[])]);i.addEventListener('cancel',()=>fin([]));i.click()})}
const defName=()=>'掃描文件 '+G.fDT(Date.now());
const FILTERS=[['color','原色'],['bw','黑白文件'],['gray','灰階']];

G.css(`
.sc-stage{position:relative;margin:0 auto 12px;touch-action:none;user-select:none;-webkit-user-select:none}
.sc-stage>canvas.img{display:block;width:100%;height:100%;border-radius:8px;background:#000}
.sc-stage svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible}
.sc-h{position:absolute;width:60px;height:60px;margin:-30px 0 0 -30px;border-radius:50%;touch-action:none;cursor:grab;display:grid;place-items:center;z-index:2}
.sc-h:after{content:"";width:28px;height:28px;border-radius:50%;background:color-mix(in srgb,var(--acc) 45%,transparent);border:4px solid var(--acc);box-shadow:0 0 0 2px rgba(0,0,0,.5)}
.sc-h.on:after{width:20px;height:20px;background:transparent}
.sc-mag{position:absolute;top:6px;width:140px;height:140px;border-radius:50%;border:4px solid var(--acc);box-shadow:0 4px 16px rgba(0,0,0,.5);pointer-events:none;z-index:3;background:#000}
.sc-prev{display:block;max-width:100%;max-height:58vh;margin:0 auto 12px;border-radius:8px;box-shadow:0 2px 12px rgba(0,0,0,.25);background:#fff}
.sc-pages{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:14px 0}
.sc-pg{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:8px;position:relative}
.sc-pg img{width:100%;aspect-ratio:.72;object-fit:contain;background:var(--field);border-radius:8px;display:block;cursor:pointer}
.sc-pg .no{position:absolute;left:14px;top:14px;background:var(--bar);color:#fff;border-radius:999px;padding:2px 12px;font-weight:900;font-size:16px}
.sc-ops{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-top:8px}
.sc-ops button{min-height:46px;border:1.5px solid var(--line);background:var(--card);border-radius:10px;font-size:16px;font-weight:700;cursor:pointer;padding:4px}
.sc-ops button.del{color:var(--red);border-color:#f0b5ae}
.sc-ops button:disabled{opacity:.35}
.sc-ops button.wide{grid-column:1/-1}
.sc-thumb{width:62px;height:82px;object-fit:cover;border-radius:8px;background:var(--field);flex:none;border:1px solid var(--line)}
.sc-name{font-size:20px;font-weight:900;word-break:break-all}
.sc-big{width:100%;display:block;border-radius:8px;background:#fff}
`);

/* ================= 調整四角 ================= */
/* srcC：原圖 canvas；q0：四角（srcC 座標）→ Promise<q 或 null> */
function cropUI(srcC,q0,title){return new Promise(resolve=>{
  let done=false;const fin=v=>{if(done)return;done=true;removeEventListener('resize',layout);resolve(v);F.close()};
  const F=G.full(title,{onClose:()=>fin(null)});
  F.body.innerHTML='<p class="note">用手指拖動四個<b>黃色圓點</b>，對準文件的四個角。</p>'+
    '<div class="sc-stage"><canvas class="img"></canvas><svg><polygon fill="rgba(242,183,5,.18)" stroke="#f2b705" stroke-width="3" stroke-linejoin="round"/></svg>'+
    [0,1,2,3].map(i=>'<div class="sc-h" data-i="'+i+'"></div>').join('')+'<canvas class="sc-mag hide" width="280" height="280"></canvas></div>'+
    '<div class="g2"><button class="btn line sm" data-a="auto" type="button">自動找邊</button><button class="btn line sm" data-a="all" type="button">用整張照片</button></div>'+
    '<div class="g2" style="margin-top:10px"><button class="btn line" data-a="no" type="button">取消</button><button class="btn pri" data-a="ok" type="button">'+G.IC.check+'下一步</button></div>';
  const st=G.$('.sc-stage',F.body),cv=G.$('canvas.img',st),poly=G.$('polygon',st),hs=G.$$('.sc-h',st),mag=G.$('.sc-mag',st),mg=mag.getContext('2d');
  const SW=srcC.width,SH=srcC.height;let q=q0.map(p=>[...p]),k=1;
  function layout(){
    const aw=Math.min(F.body.clientWidth||innerWidth,640)-32,ah=Math.max(240,innerHeight*.6);
    k=Math.min(aw/SW,ah/SH);const dw=Math.round(SW*k),dh=Math.round(SH*k),dpr=Math.min(2,devicePixelRatio||1);
    st.style.width=dw+'px';st.style.height=dh+'px';cv.width=Math.round(dw*dpr);cv.height=Math.round(dh*dpr);
    cv.getContext('2d').drawImage(srcC,0,0,cv.width,cv.height);draw()}
  function draw(){poly.setAttribute('points',q.map(p=>(p[0]*k).toFixed(1)+','+(p[1]*k).toFixed(1)).join(' '));
    hs.forEach((h,i)=>{h.style.left=q[i][0]*k+'px';h.style.top=q[i][1]*k+'px'});
    poly.setAttribute('stroke',convex(q)?'#f2b705':'#d92d20')}
  function magAt(p){const z=3,r=140/2/z*(1/k);/* 原圖上要放大的半徑 */
    mag.classList.remove('hide');mag.style.left=(p[0]*k<st.clientWidth/2?st.clientWidth-146:6)+'px';
    mg.fillStyle='#000';mg.fillRect(0,0,280,280);mg.drawImage(srcC,p[0]-r,p[1]-r,2*r,2*r,0,0,280,280);
    mg.strokeStyle='#f2b705';mg.lineWidth=3;mg.beginPath();mg.moveTo(140,110);mg.lineTo(140,170);mg.moveTo(110,140);mg.lineTo(170,140);mg.stroke()}
  hs.forEach(h=>{const i=+h.dataset.i;let off=null;
    h.addEventListener('pointerdown',e=>{e.preventDefault();h.setPointerCapture(e.pointerId);h.classList.add('on');const R=st.getBoundingClientRect();
      off=[q[i][0]*k-(e.clientX-R.left),q[i][1]*k-(e.clientY-R.top)];magAt(q[i])});
    h.addEventListener('pointermove',e=>{if(!off)return;const R=st.getBoundingClientRect();
      q[i]=[G.clamp((e.clientX-R.left+off[0])/k,0,SW),G.clamp((e.clientY-R.top+off[1])/k,0,SH)];draw();magAt(q[i])});
    const up=()=>{off=null;h.classList.remove('on');mag.classList.add('hide')};
    h.addEventListener('pointerup',up);h.addEventListener('pointercancel',up)});
  F.body.querySelector('[data-a=auto]').onclick=()=>{const d=detectOn(srcC);if(d){q=d;draw()}else G.toast('找不到文件邊緣，請自己拖動四個角')};
  F.body.querySelector('[data-a=all]').onclick=()=>{q=[[0,0],[SW,0],[SW,SH],[0,SH]];draw()};
  F.body.querySelector('[data-a=no]').onclick=()=>fin(null);
  F.body.querySelector('[data-a=ok]').onclick=()=>{if(!convex(q))return G.toast('四個角交叉了，請重新拖動');fin(q.map(p=>[...p]))};
  addEventListener('resize',layout);requestAnimationFrame(layout);
})}
/* 在 canvas 上偵測（先縮到 ~400px） */
function detectOn(srcC){const s=Math.min(1,DET_MAX/Math.max(srcC.width,srcC.height)),c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(srcC.width*s));c.height=Math.max(1,Math.round(srcC.height*s));c.getContext('2d').drawImage(srcC,0,0,c.width,c.height);
  const d=detect(imgData(c));if(!d)return null;const fx=srcC.width/c.width,fy=srcC.height/c.height;
  return d.map(([x,y])=>[G.clamp(x*fx,0,srcC.width),G.clamp(y*fy,0,srcC.height)])}

/* ================= 選效果 ================= */
/* base：轉正後的影像 → Promise<{blob,filter} | 'back' | null> */
function filterUI(base,title){return new Promise(resolve=>{
  let done=false;const fin=v=>{if(done)return;done=true;resolve(v);F.close()};
  const F=G.full(title,{onClose:()=>fin(null)});
  let mode=G.LS.get('scanFilter','color'),img=base;
  F.body.innerHTML='<canvas class="sc-prev"></canvas><div class="seg" style="margin-bottom:12px">'+FILTERS.map(([v,l])=>'<button type="button" data-f="'+v+'">'+l+'</button>').join('')+'</div>'+
    '<div class="g2"><button class="btn line sm" data-a="back" type="button">← 重新調整四角</button><button class="btn line sm" data-a="rot" type="button">↻ 轉 90 度</button></div>'+
    '<button class="btn pri full" data-a="ok" type="button" style="margin-top:12px">'+G.IC.check+'加入這一頁</button>';
  const cv=G.$('.sc-prev',F.body);
  const show=async()=>{G.$$('[data-f]',F.body).forEach(b=>b.classList.toggle('on',b.dataset.f===mode));G.busy('處理中…');await tick();
    try{toCanvas(filter(img,mode),cv)}finally{G.busy(false)}};
  G.$$('[data-f]',F.body).forEach(b=>b.onclick=()=>{mode=b.dataset.f;G.LS.set('scanFilter',mode);show()});
  F.body.querySelector('[data-a=rot]').onclick=()=>{img=rot90(img);show()};
  F.body.querySelector('[data-a=back]').onclick=()=>fin('back');
  F.body.querySelector('[data-a=ok]').onclick=async()=>{G.busy('存檔中…');try{fin({blob:await G.canvasBlob(cv,.88),filter:mode})}catch(e){G.toast('存檔失敗：'+e.message)}finally{G.busy(false)}};
  show();
})}

/* 一張照片 → 一頁。q0（0~1 正規化）可給先前的四角。回傳 {blob,src:{file,q}} 或 null */
async function processFile(file,title,q0){
  G.busy('讀取照片…');let srcC;
  try{srcC=scaled(await G.blobImg(file),SRC_MAX)}catch(e){G.busy(false);G.toast('這張照片打不開');return null}
  const SW=srcC.width,SH=srcC.height;
  let q=q0?q0.map(([x,y])=>[x*SW,y*SH]):(detectOn(srcC)||inset(SW,SH));
  G.busy(false);
  for(;;){
    q=await cropUI(srcC,q,title);if(!q)return null;
    const sz=outSize(q);if(!sz){G.toast('框選範圍太小了');q=inset(SW,SH);continue}
    G.busy('轉正中…');let w;
    try{w=await warp(imgData(srcC),q,sz.w,sz.h,p=>G.busy('轉正中… '+Math.round(p*100)+'%'))}finally{G.busy(false)}
    if(!w){G.toast('四個角的位置不對，請重新調整');continue}
    const r=await filterUI(w,title);
    if(r==='back')continue;if(!r)return null;
    return {blob:r.blob,src:{file,q:q.map(([x,y])=>[x/SW,y/SH])}};
  }
}

/* ================= 文件編輯（開啟／新掃描） ================= */
G.scan={_m:{solve,homography,applyH,convex,outSize,warp,grayOf,boxBlur,otsu,morph,detect,inset,filter,rot90}};

G.scan.open=async(docId)=>{
  let doc=docId?await G.db.get('d',docId):null,isNew=!doc;
  if(!doc)doc={id:G.uid(),t:Date.now(),pid:G.S.active,name:defName(),pages:[]};
  /* items：{blob, src?:{file,q}}；src 只有這次加的頁面才有（可重新裁切） */
  const items=(doc.pages||[]).map(b=>({blob:b}));
  let urls=[];
  const F=G.full(isNew?'掃描文件':'文件',{onClose:async()=>{urls.forEach(u=>URL.revokeObjectURL(u));urls=[];
    if(!isNew&&!items.length&&await G.ask('這份文件沒有任何頁面了，要刪除嗎？','刪除'))await G.db.del('d',doc.id)}});
  const save=async()=>{if(!items.length&&isNew)return;doc.pages=items.map(x=>x.blob);
    try{await G.db.put('d',doc);isNew=false}catch(e){G.toast('存檔失敗（可能空間不足）')}};
  const fname=()=>G.safeName(doc.name);

  function render(){
    urls.forEach(u=>URL.revokeObjectURL(u));urls=[];
    const P=G.proj(doc.pid);
    F.body.innerHTML='<div class="card"><div class="row sb"><div><div class="sc-name">'+G.esc(doc.name)+'</div><div class="hint">'+G.esc(P?P.name:'（案場已刪除）')+'・共 '+items.length+' 頁</div></div>'+
      '<button class="btn line sm" data-a="ren" type="button" style="flex:none">'+G.IC.edit+'改名</button></div></div>'+
      '<div class="g2"><button class="btn pri" data-a="cam" type="button">'+G.IC.cam+'拍照加一頁</button><button class="btn line" data-a="alb" type="button">'+G.IC.img+'從相簿加頁</button></div>'+
      (items.length?'<div class="sc-pages">'+items.map((x,i)=>{const u=URL.createObjectURL(x.blob);urls.push(u);
        return '<div class="sc-pg"><img src="'+u+'" data-v="'+i+'" alt="第 '+(i+1)+' 頁"><span class="no">'+(i+1)+'</span><div class="sc-ops">'+
          '<button type="button" data-up="'+i+'"'+(i?'':' disabled')+'>↑ 往前</button><button type="button" data-dn="'+i+'"'+(i<items.length-1?'':' disabled')+'>↓ 往後</button>'+
          '<button type="button" data-rot="'+i+'">↻ 轉向</button><button type="button" class="del" data-del="'+i+'">刪除</button>'+
          (x.src?'<button type="button" class="wide" data-crop="'+i+'">重新裁切</button>':'')+'</div></div>'}).join('')+'</div>'
        :'<div class="empty">還沒有頁面<br>按上面的按鈕拍文件</div>')+
      (items.length?'<div class="g2"><button class="btn dark" data-a="pdf" type="button">'+G.IC.pdf+'合併成 PDF</button><button class="btn line" data-a="jpg" type="button">'+G.IC.share+'分享 JPG</button></div>':'')+
      '<div class="g2" style="margin-top:10px"><button class="btn line sm" data-a="mv" type="button">'+G.IC.folder+'移到其他案場</button>'+
      '<button class="btn red sm" data-a="del" type="button">'+G.IC.trash+'刪除文件</button></div>';
    const on=(a,fn)=>{const b=F.body.querySelector('[data-a='+a+']');if(b)b.onclick=fn};
    on('ren',async()=>{const v=await G.input('文件名稱',{value:doc.name,clear:false});if(v){doc.name=v;await save();render()}});
    on('cam',()=>add(pickFiles(true)));
    on('alb',()=>add(pickFiles(false)));
    on('pdf',async()=>{G.busy('製作 PDF…');let pdf;
      try{const pages=[];for(let i=0;i<items.length;i++){G.busy('製作 PDF… '+(i+1)+'/'+items.length);pages.push({jpeg:await G.jpeg(items[i].blob,2000,.85)})}
        pdf=await G.pdf.make(pages)}catch(e){G.toast('PDF 製作失敗：'+e.message)}finally{G.busy(false)}
      if(pdf)G.out(pdf,fname()+'.pdf')});
    on('jpg',()=>G.outMany(items.map((x,i)=>({blob:x.blob,name:fname()+'_'+G.pad(i+1)+'.jpg'})),fname()+'.zip'));
    on('mv',async()=>{const v=await G.pick('移到哪個案場？',G.S.projects.map(p=>[p.id,p.name]),doc.pid);if(v&&v!==doc.pid){doc.pid=v;await save();render();G.toast('已移到「'+(G.proj(v)||{}).name+'」')}});
    on('del',async()=>{if(isNew&&!items.length)return F.close();
      if(!await G.ask('要刪除「'+doc.name+'」嗎？','刪除','共 '+items.length+' 頁，刪除後無法復原'))return;
      if(!isNew)await G.db.del('d',doc.id);items.length=0;isNew=true;F.close();G.toast('已刪除')});
    G.$$('[data-v]',F.body).forEach(b=>b.onclick=()=>view(+b.dataset.v));
    G.$$('[data-up]',F.body).forEach(b=>b.onclick=async()=>{const i=+b.dataset.up;[items[i-1],items[i]]=[items[i],items[i-1]];await save();render()});
    G.$$('[data-dn]',F.body).forEach(b=>b.onclick=async()=>{const i=+b.dataset.dn;[items[i+1],items[i]]=[items[i],items[i+1]];await save();render()});
    G.$$('[data-rot]',F.body).forEach(b=>b.onclick=async()=>{const i=+b.dataset.rot;G.busy('轉向中…');
      try{items[i]={blob:await rotBlob(items[i].blob)}}catch(e){G.toast('轉向失敗')}finally{G.busy(false)}await save();render()});
    G.$$('[data-del]',F.body).forEach(b=>b.onclick=async()=>{const i=+b.dataset.del;if(!await G.ask('要刪除第 '+(i+1)+' 頁嗎？','刪除'))return;items.splice(i,1);await save();render()});
    G.$$('[data-crop]',F.body).forEach(b=>b.onclick=async()=>{const i=+b.dataset.crop,x=items[i];
      const r=await processFile(x.src.file,'重新裁切 第 '+(i+1)+' 頁',x.src.q);if(r){items[i]=r;await save();render()}});
  }
  /* 加頁：files 是 pickFiles 的 Promise */
  async function add(pf){const files=await pf;if(!files.length)return;let n=0;
    for(let i=0;i<files.length;i++){
      const r=await processFile(files[i],files.length>1?'第 '+(i+1)+'/'+files.length+' 張':'第 '+(items.length+1)+' 頁');
      if(!r){if(i<files.length-1&&await G.ask('還有 '+(files.length-1-i)+' 張沒處理，要繼續嗎？','繼續'))continue;break}
      items.push(r);n++;await save();render()}
    if(n)G.toast('已加入 '+n+' 頁')}
  function view(i){const V=G.full(doc.name+' 第 '+(i+1)+' 頁'),u=URL.createObjectURL(items[i].blob);
    V.body.innerHTML='<img class="sc-big" src="'+u+'" alt="">';const c=V.close;V.close=()=>{URL.revokeObjectURL(u);c()};V.el.querySelector('.back').onclick=()=>V.close()}
  render();
  return F;
};

/* ================= 文件清單 ================= */
let listEl=null,listUrls=[],showAll=false;
G.scan.renderList=async(el)=>{
  listEl=el;
  const all=await G.list('d'),P=G.cur()||{},docs=showAll?all:all.filter(d=>d.pid===P.id);
  if(listEl!==el)return;
  listUrls.forEach(u=>URL.revokeObjectURL(u));listUrls=[];
  el.innerHTML='<button class="btn pri full" data-a="new" type="button" style="min-height:64px;font-size:20px">'+G.IC.scan+'掃描新文件</button>'+
    '<select data-a="flt" style="margin:12px 0"><option value="cur">只看目前案場：'+G.esc(P.name||'')+'</option><option value="all"'+(showAll?' selected':'')+'>全部案場（'+all.length+' 份）</option></select>'+
    (docs.length?'<div class="list">'+docs.map(d=>{const pg=d.pages||[];let im='<span class="sc-thumb"></span>';
      if(pg[0]){const u=URL.createObjectURL(pg[0]);listUrls.push(u);im='<img class="sc-thumb" src="'+u+'" alt="">'}
      const pj=showAll?G.proj(d.pid):null;
      return '<button class="item" type="button" data-id="'+G.esc(d.id)+'">'+im+'<div><div class="t">'+G.esc(d.name)+'</div><div class="s">共 '+pg.length+' 頁・'+G.fDT(d.t)+'</div>'+
        (showAll?'<div class="s">'+G.esc(pj?pj.name:'（案場已刪除）')+'</div>':'')+'</div><span class="r">›</span></button>'}).join('')+'</div>'
      :'<div class="empty">'+G.IC.scan.replace('<svg','<svg width="48" height="48" style="margin:0 auto 8px"')+'還沒有掃描文件<br>按上面的黃色按鈕開始</div>');
  el.querySelector('[data-a=new]').onclick=()=>G.scan.open();
  el.querySelector('[data-a=flt]').onchange=e=>{showAll=e.target.value==='all';G.scan.renderList(el)};
  G.$$('[data-id]',el).forEach(b=>b.onclick=()=>G.scan.open(b.dataset.id));
};
G.on('data:d',()=>{if(listEl&&listEl.isConnected)G.scan.renderList(listEl)});
})();
