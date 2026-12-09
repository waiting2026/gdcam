/* 工地相機 V2：浮水印與標註繪製
   G.wmRows(f,t,wm)               → [[標籤,值],...]
   G.drawWM(g,W,H,f,t,wm)         → 畫浮水印，回傳範圍 {x,y,w,h}
   G.drawMarks(g,marks,W,H)       → 畫標註（筆、圈、框、箭頭、尺寸線、文字、馬賽克）
   G.paint(canvas,img,p,max,opt)  → 照片＋裁切＋旋轉＋標註＋浮水印
   G.renderPhoto(p,max,opt)       → 新 canvas                                       */
'use strict';
(()=>{
const G=window.G;
G.TPLS=[['board','工程黑板'],['white','白底表格'],['bar','資訊條'],['corner','角落文字']];
G.TITLES=['','施工照片','查驗紀錄','缺失改善','材料進場','自主檢查'];
const fit=(g,s,w)=>{s=String(s);if(g.measureText(s).width<=w)return s;while(s.length&&g.measureText(s+'…').width>w)s=s.slice(0,-1);return s+'…'};
/* 長字自動換行（最多 n 行） */
const wrap=(g,s,w,n=2)=>{s=String(s);const out=[];let line='';for(const ch of s){if(g.measureText(line+ch).width>w&&line){out.push(line);line=ch;if(out.length===n-1)break}else line+=ch}
  const rest=s.slice(out.join('').length);if(out.length===n-1&&rest)out.push(fit(g,rest,w));else if(line)out.push(line);return out.length?out:['']};
G.wmVal=(k,f,t,wm)=>{
  if(k==='date')return G.fDate(t)+'（'+G.WK[new Date(t).getDay()]+'）';
  if(k==='time')return G.fTime(t);
  if(k==='gps')return f.lat!=null?(+f.lat).toFixed(5)+', '+(+f.lng).toFixed(5):'';
  if(k==='cat')return (f.cat||'')+(f.stage?'・'+f.stage:'');
  if(k.startsWith('c_'))return (f.custom||{})[k]||'';
  return f[k]||''};
G.wmRows=(f,t,wm)=>{wm=wm||G.S.wm;const lab=Object.fromEntries(G.WF);(wm.custom||[]).forEach(c=>lab[c.id]=c.label);
  const order=[...wm.order.filter(k=>lab[k]),...(wm.custom||[]).map(c=>c.id).filter(k=>!wm.order.includes(k))];
  return order.filter(k=>k!=='company'&&(k.startsWith('c_')?wm.show[k]!==0:wm.show[k])).map(k=>[lab[k],G.wmVal(k,f,t,wm),k]).filter(r=>r[1])};

G.drawWM=(g,W,H,f,t,wm)=>{
  wm=wm||G.S.wm;const FONT=G.FONTS[wm.font]||G.FONTS.sans;
  const u=Math.min(W,H)/100*(wm.size||1),m=2.2*u,rows=G.wmRows(f,t,wm),logo=wm.show.company!==0&&f.logo?G.logoImg(f.logo):null;
  const company=wm.show.company?f.company:'',title=wm.title||'',op=wm.opacity??.9;
  const place=(bw,bh)=>({x:m+G.clamp(wm.x??0,0,1)*Math.max(0,W-2*m-bw),y:m+G.clamp(wm.y??1,0,1)*Math.max(0,H-2*m-bh)});
  let R;g.save();g.textBaseline='middle';g.textAlign='left';
  if(wm.tpl==='board'||wm.tpl==='white'){
    const white=wm.tpl==='white',fs=3.6*u,lh=fs*1.7;g.font='500 '+fs*.9+'px '+FONT;
    const lw=Math.max(fs*3,...rows.map(r=>g.measureText(r[0]).width))+fs*.8;g.font='700 '+fs+'px '+FONT;
    const vw=Math.min(W*.68-lw,Math.max(fs*8,...rows.map(r=>g.measureText(r[1]).width+fs)));
    const bw=lw+vw,hasHead=!!(company||logo||title),hh=hasHead?lh*1.15:0;
    /* 每列可能換成兩行 */
    const lines=rows.map(r=>{g.font='700 '+fs+'px '+FONT;return wrap(g,r[1],vw-fs*.6,2)});
    const rh=lines.map(l=>l.length>1?lh*1.6:lh),bh=hh+rh.reduce((a,b)=>a+b,0);
    const {x,y}=place(bw,bh);R={x,y,w:bw,h:bh};
    const ink=white?'#1b1d1e':'#ffffff',sub=white?'#4a4f52':'rgba(255,255,255,.82)',grid=white?'rgba(0,0,0,.55)':'rgba(255,255,255,.6)';
    g.globalAlpha=op;g.fillStyle=white?'#ffffff':'#23463a';g.fillRect(x,y,bw,bh);g.globalAlpha=1;
    if(hasHead){g.globalAlpha=op;g.fillStyle=white?'#f2b705':'rgba(255,255,255,.1)';g.fillRect(x,y,bw,hh);g.globalAlpha=1}
    g.strokeStyle=white?'#1b1d1e':'rgba(255,255,255,.92)';g.lineWidth=Math.max(1,.3*u);g.strokeRect(x,y,bw,bh);
    if(hasHead){let tx=x+fs*.5;if(logo){const h2=hh*.72,w2=logo.width/logo.height*h2;g.drawImage(logo,tx,y+(hh-h2)/2,w2,h2);tx+=w2+fs*.4}
      g.fillStyle=white?'#1b1d1e':'#fff';g.font='900 '+fs*1.1+'px '+FONT;
      if(title){g.textAlign='right';const tw2=g.measureText(title).width;g.fillText(title,x+bw-fs*.5,y+hh/2);g.textAlign='left';g.fillText(fit(g,company,x+bw-tx-tw2-fs*1.4),tx,y+hh/2)}
      else g.fillText(fit(g,company,x+bw-tx-fs*.4),tx,y+hh/2)}
    g.lineWidth=Math.max(1,.16*u);g.strokeStyle=grid;let ry=y+hh;
    rows.forEach((r,i)=>{if(i||hasHead){g.beginPath();g.moveTo(x,ry);g.lineTo(x+bw,ry);g.stroke()}
      g.font='500 '+fs*.9+'px '+FONT;g.fillStyle=sub;g.fillText(r[0],x+fs*.5,ry+rh[i]/2);
      g.font='700 '+fs+'px '+FONT;g.fillStyle=r[2]==='cat'&&f.cat==='缺失'?(white?'#c0261b':'#ffb4ab'):ink;
      const L=lines[i];if(L.length>1){g.fillText(L[0],x+lw+fs*.3,ry+rh[i]*.3);g.fillText(L[1],x+lw+fs*.3,ry+rh[i]*.7)}else g.fillText(L[0],x+lw+fs*.3,ry+rh[i]/2);ry+=rh[i]});
    g.beginPath();g.moveTo(x+lw,y+hh);g.lineTo(x+lw,y+bh);g.stroke();
  }else if(wm.tpl==='bar'){
    const fs=3.6*u,big=fs*1.45,get=k=>rows.find(r=>r[2]===k),dt=[get('date'),get('time')].filter(Boolean).map(r=>r[1]).join(' ');
    const main=['project','building','area','item','work'],rest=rows.filter(r=>!['date','time'].includes(r[2]));
    const l2=rest.filter(r=>main.includes(r[2])).map(r=>r[1]),l3=rest.filter(r=>!main.includes(r[2])).map(r=>(['weather','by','contractor','cat'].includes(r[2])?r[0]+' ':'')+r[1]);
    const L=[dt?[big,'900',(title?title+'　':'')+dt]:(title?[big,'900',title]:null),l2.length?[fs,'700',l2.join('｜')]:null,l3.length?[fs*.92,'500',l3.join('・')]:null].filter(Boolean);
    const bh=L.reduce((a,l)=>a+l[0]*1.5,0)+m,top=(wm.y??1)<.5,y=top?0:H-bh;R={x:0,y,w:W,h:bh};
    g.globalAlpha=op;g.fillStyle='rgba(0,0,0,.62)';g.fillRect(0,y,W,bh);g.globalAlpha=1;g.fillStyle=G.S.accent||'#f2b705';g.fillRect(0,top?y+bh-.5*u:y,W,.5*u);
    let rx=W-m;if(logo){const h2=bh*.5,w2=logo.width/logo.height*h2;rx-=w2;g.drawImage(logo,rx,y+(bh-h2)/2,w2,h2);rx-=fs*.6}
    g.font='700 '+fs+'px '+FONT;const cw=company?g.measureText(company).width:0;g.fillStyle=wm.color;g.textAlign='right';if(company)g.fillText(company,rx,y+bh/2);g.textAlign='left';
    const maxw=rx-cw-fs-m;let cy=y+m/2;L.forEach(l=>{g.font=l[1]+' '+l[0]+'px '+FONT;g.fillStyle=wm.color;g.fillText(fit(g,l[2],maxw),m,cy+l[0]*.75);cy+=l[0]*1.5});
  }else{
    const fs=3.3*u,big=fs*2,get=k=>rows.find(r=>r[2]===k),tm=get('time'),dt=get('date'),rest=rows.filter(r=>!['date','time'].includes(r[2]));
    const L=[];if(title)L.push([fs*1.1,'900',title]);if(tm)L.push([big,'900',tm[1]]);if(dt)L.push([fs,'700',dt[1]]);if(company)L.push([fs,'900',company]);rest.forEach(r=>L.push([fs*.95,'700',r[0]+'：'+r[1]]));
    const hh=L.reduce((a,l)=>a+l[0]*1.4,0);let w=0;L.forEach(l=>{g.font=l[1]+' '+l[0]+'px '+FONT;w=Math.max(w,g.measureText(l[2]).width)});w=Math.min(w,W*.7);
    const lgH=logo?fs*2.4:0,lgW=logo?logo.width/logo.height*lgH:0,bw=Math.max(w,lgW)+1.4*u,bh=hh+(logo?lgH+fs*.4:0);
    const {x:bx,y:by}=place(bw,bh),left=(wm.x??0)<.5;R={x:bx,y:by,w:bw,h:bh};
    if(logo){g.globalAlpha=op;g.drawImage(logo,left?bx+1.4*u:bx+bw-lgW-1.4*u,by,lgW,lgH);g.globalAlpha=1}
    const y=by+(logo?lgH+fs*.4:0);
    g.fillStyle=G.S.accent||'#f2b705';g.fillRect(left?bx:bx+bw-.7*u,y,.7*u,hh);
    g.shadowColor='rgba(0,0,0,.75)';g.shadowBlur=1.2*u;g.shadowOffsetY=.25*u;let cy=y;
    L.forEach(l=>{g.font=l[1]+' '+l[0]+'px '+FONT;g.fillStyle=wm.color;g.textAlign=left?'left':'right';g.fillText(fit(g,l[2],w),left?bx+1.4*u:bx+bw-1.4*u,cy+l[0]*.7);cy+=l[0]*1.4});
  }
  g.restore();return R;
};

/* ---------- 標註 ----------
   {k:'pen',p:[[x,y]...],c}  {k:'circle'|'box'|'arrow'|'dim'|'mosaic',x1,y1,x2,y2,c,s?}  {k:'text',x,y,s,c}  座標皆 0~1 */
G.drawMarks=(g,M,W,H)=>{if(!M||!M.length)return;const k=Math.min(W,H);g.save();g.lineCap='round';g.lineJoin='round';
  for(const m of M.filter(m=>m.k==='mosaic')){const x=Math.min(m.x1,m.x2)*W,y=Math.min(m.y1,m.y2)*H,w=Math.abs(m.x2-m.x1)*W,h=Math.abs(m.y2-m.y1)*H;if(w<2||h<2)continue;
    const b=Math.max(6,k*.025),tw=Math.max(1,Math.round(w/b)),th=Math.max(1,Math.round(h/b)),t=document.createElement('canvas');t.width=tw;t.height=th;t.getContext('2d').drawImage(g.canvas,x,y,w,h,0,0,tw,th);
    g.imageSmoothingEnabled=false;g.drawImage(t,0,0,tw,th,x,y,w,h);g.imageSmoothingEnabled=true}
  const lw=k*.008;
  M.forEach(m=>{g.strokeStyle=g.fillStyle=m.c||'#d92d20';g.lineWidth=lw*(m.w||1);
    if(m.k==='pen'){g.beginPath();m.p.forEach((q,i)=>i?g.lineTo(q[0]*W,q[1]*H):g.moveTo(q[0]*W,q[1]*H));g.stroke()}
    else if(m.k==='circle'){g.beginPath();g.ellipse((m.x1+m.x2)/2*W,(m.y1+m.y2)/2*H,Math.abs(m.x2-m.x1)/2*W+1,Math.abs(m.y2-m.y1)/2*H+1,0,0,7);g.stroke()}
    else if(m.k==='box'){g.strokeRect(Math.min(m.x1,m.x2)*W,Math.min(m.y1,m.y2)*H,Math.abs(m.x2-m.x1)*W,Math.abs(m.y2-m.y1)*H)}
    else if(m.k==='arrow'||m.k==='dim'){const a=[m.x1*W,m.y1*H],b=[m.x2*W,m.y2*H],an=Math.atan2(b[1]-a[1],b[0]-a[0]),h=k*.035;
      g.beginPath();g.moveTo(...a);g.lineTo(...b);
      const head=(p,dir)=>{g.moveTo(p[0]-dir*h*Math.cos(an-.45),p[1]-dir*h*Math.sin(an-.45));g.lineTo(...p);g.lineTo(p[0]-dir*h*Math.cos(an+.45),p[1]-dir*h*Math.sin(an+.45))};
      head(b,1);if(m.k==='dim'){head(a,-1);const n=an+Math.PI/2,e=k*.025;[a,b].forEach(p=>{g.moveTo(p[0]+e*Math.cos(n),p[1]+e*Math.sin(n));g.lineTo(p[0]-e*Math.cos(n),p[1]-e*Math.sin(n))})}
      g.stroke();
      if(m.k==='dim'&&m.s){const cx=(a[0]+b[0])/2,cy=(a[1]+b[1])/2;let r=an;if(r>Math.PI/2||r<-Math.PI/2)r+=Math.PI;g.save();g.translate(cx,cy);g.rotate(r);g.font='900 '+k*.045+'px '+G.FONT;g.textAlign='center';g.textBaseline='bottom';
        g.lineWidth=k*.012;g.strokeStyle='rgba(0,0,0,.65)';g.strokeText(m.s,0,-k*.012);g.fillText(m.s,0,-k*.012);g.restore()}}
    else if(m.k==='text'){g.font='900 '+k*.055*(m.z||1)+'px '+G.FONT;g.textBaseline='middle';g.lineWidth=k*.012;g.strokeStyle='rgba(0,0,0,.6)';g.strokeText(m.s,m.x*W,m.y*H);g.fillText(m.s,m.x*W,m.y*H)}});
  g.restore()};

/* 照片 → canvas。p {crop:{x,y,w,h}0~1, rot:0/90/180/270, marks, f, t, wm}
   opt {noWM, noMarks, wm(覆蓋樣式)}；回傳 canvas，canvas.wmRect 為浮水印範圍 */
G.paint=(c,im,p,max=1600,opt={})=>{
  const IW=im.naturalWidth||im.width,IH=im.naturalHeight||im.height,cr=p.crop||{x:0,y:0,w:1,h:1};
  const sx=cr.x*IW,sy=cr.y*IH,sw=cr.w*IW,sh=cr.h*IH,rot=((p.rot||0)%360+360)%360,side=rot%180!==0;
  const s=Math.min(1,max/Math.max(sw,sh)),dw=Math.round(sw*s),dh=Math.round(sh*s);
  c.width=side?dh:dw;c.height=side?dw:dh;const g=c.getContext('2d');
  g.save();g.translate(c.width/2,c.height/2);g.rotate(rot*Math.PI/180);g.drawImage(im,sx,sy,sw,sh,-dw/2,-dh/2,dw,dh);g.restore();
  if(!opt.noMarks)G.drawMarks(g,p.marks,c.width,c.height);
  c.wmRect=null;if(!opt.noWM&&!p.nowm&&p.f)c.wmRect=G.drawWM(g,c.width,c.height,p.f,p.t||Date.now(),opt.wm||p.wm||G.S.wm);
  return c};
G.renderPhoto=async(p,max=1600,opt={})=>G.paint(document.createElement('canvas'),await G.imgOf(p),p,max,opt);
/* 照片輸出成 JPEG Blob（含浮水印） */
G.photoJpeg=async(p,max=3000,opt={})=>G.canvasBlob(await G.renderPhoto(p,max,opt),.9);
G.photoName=(p,ext='jpg')=>G.safeName([G.fDate(p.t).replace(/\//g,''),G.fTime(p.t).replace(':',''),p.f.area,p.f.work].filter(Boolean).join('_'))+'.'+ext;

/* 縮圖快取 */
const TH=new Map();
G.thumb=async p=>{const k=p.id+':'+(p.v||0);if(!TH.has(k)){if(TH.size>400)TH.delete(TH.keys().next().value);TH.set(k,(await G.renderPhoto(p,360)).toDataURL('image/jpeg',.78))}return TH.get(k)};
G.on('logo',()=>TH.clear());
})();
