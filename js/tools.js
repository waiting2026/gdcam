/* 工地相機 V2：工具頁
   點工紀錄(labor)、電動工具清冊(tool)、材料進出(mat)、工程計算(calc)、安全計算(safe)、安全計畫書(plan)
   紀錄都存在 store 'r'：{id,type,pid,t,date:'YYYY-MM-DD',data:{...}}
   純計算函式放在 G.tools._test，方便 Node 測試。                                     */
'use strict';
(()=>{
const G=window.G;
const E=G.esc;
const T=G.tools={};

/* ================= 純函式（不碰畫面） ================= */
const num=v=>{const n=parseFloat(v);return isFinite(n)?n:0};
const r4=n=>Math.round(n*1e4)/1e4;
const r2=n=>Math.round(n*100)/100;
/* 全形數字/英文/小數點 → 半形 */
const FW=s=>String(s??'').replace(/[０-９Ａ-Ｚａ-ｚ]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xFEE0)).replace(/[．。]/g,m=>m==='．'?'.':m);
const CD={'零':0,'〇':0,'一':1,'二':2,'兩':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9};
const CU={'十':10,'百':100,'千':1000,'萬':10000};
const CNCH='零〇一二兩三四五六七八九十百千萬';
const NS='[0-9.'+CNCH+'點]+';             // 數字片段（阿拉伯或中文）
function cnInt(s){
  if(s==='')return NaN;
  if(/^\d+$/.test(s))return +s;
  if(!/[十百千萬]/.test(s)){let o='';for(const ch of s){if(/\d/.test(ch))o+=ch;else if(ch in CD)o+=CD[ch];else return NaN}return +o}   // 二零二六
  let total=0,sec=0,n=null;
  for(const ch of s){
    if(ch in CD)n=CD[ch];
    else if(/\d/.test(ch))n=(n||0)*10+ +ch;
    else if(ch in CU){const u=CU[ch];if(u===10000){total=(total+sec+(n||0))*10000;sec=0}else sec+=(n===null?1:n)*u;n=null}
    else return NaN;
  }
  return total+sec+(n||0);
}
/* 中文或阿拉伯數字 → 數值：八、十二、兩、二十五、一百零五、八點五、一個半、半、1.5 */
function cnNum(s){
  s=FW(s).trim().replace(/\s+/g,'');if(!s)return NaN;
  if(/^\d*\.?\d+$/.test(s))return parseFloat(s);
  if(s==='半')return .5;
  let half=0;if(/半$/.test(s)){half=.5;s=s.replace(/個?半$/,'')}
  const m=s.split(/[點.]/);if(m.length>2)return NaN;
  let v=m[0]===''?0:cnInt(m[0]);if(isNaN(v))return NaN;
  if(m.length===2){let d='';for(const ch of m[1]){if(/\d/.test(ch))d+=ch;else if(ch in CD)d+=CD[ch];else return NaN}v=parseFloat(v+'.'+(d||'0'))}
  return v+half;
}
/* 「2.0五」這種阿拉伯＋中文黏在一起：最後一段才是數量，前面還給規格 */
function tailNum(s){
  if(/[0-9]/.test(s)&&new RegExp('['+CNCH+']').test(s)){const m=s.match(new RegExp('['+CNCH+']+$'))||s.match(/[0-9.]+$/);if(m)return {pre:s.slice(0,s.length-m[0].length),n:m[0]}}
  return {pre:'',n:s};
}
const reEsc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const PUNC=/[，,、；;：:！!？?「」『』"']/g;

const TRADES=['水電','消防','空調','弱電','泥作','雜工'];
const TRADE_ALIAS={'水電工':'水電','電工':'水電','水工':'水電','消防工':'消防','冷氣':'空調','空調工':'空調','弱電工':'弱電','泥水':'泥作','泥作工':'泥作','打雜':'雜工','小工':'雜工','粗工':'雜工'};
/* 樓層/地點正規化：地下二樓→B2、三樓→3F */
function normLoc(m){
  let s=m.trim(),pre='';const b=s.match(/^([A-Za-z])\s*棟\s*/);if(b){pre=b[1].toUpperCase()+'棟 ';s=s.slice(b[0].length)}
  let x;
  if((x=s.match(new RegExp('^地下\\s*('+NS+')\\s*樓$'))))return pre+'B'+cnNum(x[1]);
  if((x=s.match(new RegExp('^[Bb]\\s*('+NS+')\\s*[Ff樓]?$'))))return pre+'B'+cnNum(x[1]);
  if((x=s.match(new RegExp('^('+NS+')\\s*(?:[Ff]|樓)$'))))return pre+cnNum(x[1])+'F';
  if(/^[Rr]\s*[Ff]$/.test(s))return pre+'RF';
  return pre+s;
}
const LOC_RE=new RegExp('(?:[A-Za-z]\\s*棟\\s*)?(?:地下\\s*'+NS+'\\s*樓|[Bb]\\s*'+NS+'\\s*[Ff樓]?|'+NS+'\\s*(?:[Ff](?![A-Za-z])|樓)|[Rr]\\s*[Ff](?![A-Za-z])|屋頂|頂樓|機房|管道間|地下室)');

/* 點工語音：「王小明 水電 八小時 加班兩小時 B1 配管」→ {name,trade,hours,ot,loc,work,vendor} */
function parseLabor(text,tradeList){
  tradeList=tradeList||TRADES;
  const s0=FW(text).replace(PUNC,' ').replace(/。/g,' ');
  let s=s0;const out={},cut=[];
  const mask=(idx,len)=>{cut.push(idx);s=s.slice(0,idx)+' '.repeat(len)+s.slice(idx+len)};
  let m;
  /* 廠商 */
  if((m=s.match(/廠商\s*(\S+)/))){out.vendor=m[1];mask(m.index,m[0].length)}
  /* 加班 */
  m=s.match(new RegExp('加班\\s*(?:時數|時間)?\\s*('+NS+')?\\s*個?\\s*(半)?\\s*個?\\s*(?:小時|鐘頭|hr)?'));
  if(m&&(m[1]||m[2])){const v=(m[1]?cnNum(m[1]):0)+(m[2]?.5:0);if(!isNaN(v)){out.ot=v;mask(m.index,m[0].length)}}
  /* 工時 */
  m=s.match(new RegExp('(?:工時|做了?|上工)?\\s*('+NS+')?\\s*個?\\s*(半)?\\s*個?\\s*(?:小時|鐘頭|hr)'));
  if(m&&(m[1]||m[2])){const v=(m[1]?cnNum(m[1]):0)+(m[2]?.5:0);if(!isNaN(v)){out.hours=v;mask(m.index,m[0].length)}}
  if(out.hours==null&&(m=s.match(new RegExp('工時\\s*('+NS+')')))){const v=cnNum(m[1]);if(!isNaN(v)){out.hours=v;mask(m.index,m[0].length)}}
  if(out.hours==null&&(m=s.match(/半天|半工/))){out.hours=4;mask(m.index,m[0].length)}
  else if(out.hours==null&&(m=s.match(/(?:做)?(?:一天|全天|一工|整天)/))){out.hours=8;mask(m.index,m[0].length)}
  /* 工種：最早出現的，同位置取最長 */
  const keys=[...tradeList.map(t=>[t,t]),...Object.entries(TRADE_ALIAS).filter(([,t])=>tradeList.includes(t))];
  let best=null;
  for(const [k,t] of keys){const i=s.indexOf(k);if(i>=0&&(!best||i<best.i||(i===best.i&&k.length>best.k.length)))best={i,k,t}}
  if(best){out.trade=best.t;mask(best.i,best.k.length)}
  /* 地點 */
  if((m=s.match(/地點\s*(?:在|是)?\s*(\S+)/))){out.loc=normLoc(m[1]);mask(m.index,m[0].length)}
  else if((m=s.match(LOC_RE))){out.loc=normLoc(m[0]);mask(m.index,m[0].length)}
  /* 姓名：第一個辨識到的東西之前的文字 */
  const first=cut.length?Math.min(...cut):-1;
  let rest;
  if(first>0){
    const seg=s0.slice(0,first).trim();const tk=seg.split(/\s+/);
    if(seg){out.name=tk[0];}
    rest=(tk.slice(1).join(' ')+' '+s.slice(first)).replace(/\s+/g,' ').trim();
  }else{
    rest=s.replace(/\s+/g,' ').trim();
    const tk=rest.split(' ');
    if(first<0||tk.length>=2){out.name=tk.shift()||'';rest=tk.join(' ')}
  }
  if(out.name!=null){out.name=out.name.replace(/^(師傅|工人)/,'');if(!out.name)delete out.name}
  rest=rest.replace(/^(在|於|做|負責)\s*/,'').trim();
  if(rest)out.work=rest;
  return out;
}

const UNITS=['支','根','條','捲','卷','米','公尺','個','只','片','塊','包','袋','箱','盒','組','套','台','顆','桶','罐','張','式','批','噸','公斤','kg','呎','尺','捆','綑','盤','對','副','座','m'];
/* 材料語音：「進 PVC管 四分 二十支」「出 電線 2.0 五捲」→ {dir,name,spec,qty,unit,who} */
function parseMat(text,units){
  units=units||UNITS;
  let s=FW(text).replace(PUNC,' ').replace(/。/g,' ').trim();const o={};let m;
  if((m=s.match(/^(進料|進貨|進場|入庫|收料|進|入|收)\s*/))){o.dir='進';s=s.slice(m[0].length)}
  else if((m=s.match(/^(出料|出庫|領料|領用|領|出)\s*/))){o.dir='出';s=s.slice(m[0].length)}
  if((m=s.match(/(?:廠商|領用人|領料人|交給|給)\s*(\S+)\s*$/))){o.who=m[1];s=s.slice(0,m.index)}
  const ur=[...units].sort((a,b)=>b.length-a.length).map(reEsc).join('|');
  const re=new RegExp('('+NS+')\\s*('+ur+')(?![A-Za-z²])','g');let last=null;
  while((m=re.exec(s)))last=m;
  if(last){const t=tailNum(last[1]);const q=cnNum(t.n.replace(/^[.點]/,''));
    if(!isNaN(q)){o.qty=q;o.unit=last[2];s=s.slice(0,last.index)+t.pre+' '+s.slice(last.index+last[0].length)}}
  else if((m=s.match(new RegExp('(?:^|\\s)('+NS+')\\s*$')))){const q=cnNum(m[1]);if(!isNaN(q)){o.qty=q;s=s.slice(0,m.index)}}
  const rest=s.replace(/\s+/g,' ').trim();
  if(rest){
    if(rest.includes(' ')){const [a,...b]=rest.split(' ');o.name=a;o.spec=b.join(' ')}
    else{const i=rest.slice(1).search(/[0-9]|[一二三四五六七八九十兩]+(?:分|吋|寸|mm)/);if(i>=0){o.name=rest.slice(0,i+1);o.spec=rest.slice(i+1)}else o.name=rest}
  }
  if(o.spec)o.spec=o.spec.replace(/([一二三四五六七八九十兩]+)(分|吋|寸)/g,(a,n,u)=>{const v=cnNum(n);return isNaN(v)?a:v+u}).trim();
  if(!o.spec)delete o.spec;
  return o;
}

/* 點工統計 */
function laborStats(list){
  const P=new Map(),TR=new Map(),D=new Map();
  for(const r of list){const d=r.data||{},h=num(d.hours),o=num(d.ot),nm=d.name||'（未填）',tr=d.trade||'（未填）';
    let p=P.get(nm);if(!p)P.set(nm,p={name:nm,trades:new Set(),dates:new Set(),hours:0,ot:0});p.trades.add(tr);p.dates.add(r.date);p.hours+=h;p.ot+=o;
    let t=TR.get(tr);if(!t)TR.set(tr,t={trade:tr,people:new Set(),md:new Set(),hours:0,ot:0});t.people.add(nm);t.md.add(nm+'|'+r.date);t.hours+=h;t.ot+=o;
    let x=D.get(r.date);if(!x)D.set(r.date,x={date:r.date,people:new Set(),count:0,hours:0,ot:0});x.count++;x.people.add(nm);x.hours+=h;x.ot+=o}
  return {
    people:[...P.values()].map(p=>({name:p.name,trades:[...p.trades].join('、'),days:p.dates.size,hours:r4(p.hours),ot:r4(p.ot)})).sort((a,b)=>b.days-a.days||a.name.localeCompare(b.name,'zh-TW')),
    trades:[...TR.values()].map(t=>({trade:t.trade,people:t.people.size,mandays:t.md.size,hours:r4(t.hours),ot:r4(t.ot)})).sort((a,b)=>b.mandays-a.mandays),
    days:[...D.values()].map(x=>({date:x.date,people:x.people.size,count:x.count,hours:r4(x.hours),ot:r4(x.ot)})).sort((a,b)=>a.date<b.date?1:-1)};
}
/* 材料庫存：同 名稱＋規格＋單位 合併，進減出 */
function inventory(list){
  const M=new Map();
  for(const r of list){const d=r.data||{};const k=[d.name||'',d.spec||'',d.unit||''].join('|');
    let x=M.get(k);if(!x)M.set(k,x={name:d.name||'',spec:d.spec||'',unit:d.unit||'',inQ:0,outQ:0,last:''});
    const q=num(d.qty);if(d.dir==='出')x.outQ+=q;else x.inQ+=q;if((r.date||'')>x.last)x.last=r.date||''}
  return [...M.values()].map(x=>({...x,inQ:r4(x.inQ),outQ:r4(x.outQ),bal:r4(x.inQ-x.outQ)})).sort((a,b)=>a.name.localeCompare(b.name,'zh-TW')||a.spec.localeCompare(b.spec,'zh-TW'));
}

/* 單位換算：每個單位 = 基準單位的倍數 */
const UC={
  len:{l:'長度',u:[['m',1],['cm',.01],['mm',.001],['km',1000],['台尺',10/33],['台寸',1/33],['吋',.0254],['呎',.3048]]},
  area:{l:'面積',u:[['m²',1],['坪',400/121],['才（台尺²）',100/1089],['cm²',1e-4],['平方呎',.09290304],['公頃',1e4]]},
  vol:{l:'體積',u:[['m³',1],['L（公升）',.001],['立方台尺',1000/35937],['立方呎',.028316846592],['加侖（美）',.003785411784]]},
  wt:{l:'重量',u:[['kg',1],['t（公噸）',1000],['台斤',.6],['g',.001],['磅',.45359237]]},
  pres:{l:'壓力',u:[['kgf/cm²',98.0665],['MPa',1000],['bar',100],['kPa',1],['psi',6.894757293],['mH₂O',9.80665]]},
  pow:{l:'功率',u:[['kW',1],['HP（英制馬力）',.7456998716],['PS（公制馬力）',.73549875],['W',.001],['RT（冷凍噸）',3.516852842],['kcal/h',.001163],['BTU/h',.000293071]]},
  flow:{l:'流量',u:[['LPM（L/min）',1],['GPM（美制）',3.785411784],['CMH（m³/h）',1000/60],['CMM（m³/min）',1000],['L/s',60]]}
};
function convert(cat,v,from){const C=UC[cat];if(!C)return [];const f=C.u.find(x=>x[0]===from)||C.u[0];const base=num(v)*f[1];return C.u.map(([u,k])=>[u,base/k])}

/* 混凝土：長度 m、斷面/厚度 cm */
const CK={
  slab:{l:'版',f:[['L','長 (m)'],['W','寬 (m)'],['T','厚 (cm)']],v:d=>d.L*d.W*d.T/100,d:d=>'長'+d.L+'m×寬'+d.W+'m×厚'+d.T+'cm'},
  beam:{l:'梁',f:[['b','寬 (cm)'],['h','深 (cm)'],['L','長 (m)']],v:d=>d.b*d.h/1e4*d.L,d:d=>d.b+'×'+d.h+'cm，長'+d.L+'m'},
  col:{l:'方柱',f:[['b','寬 (cm)'],['h','深 (cm)'],['H','高 (m)']],v:d=>d.b*d.h/1e4*d.H,d:d=>d.b+'×'+d.h+'cm，高'+d.H+'m'},
  rcol:{l:'圓柱',f:[['D','直徑 (cm)'],['H','高 (m)']],v:d=>Math.PI*(d.D/200)**2*d.H,d:d=>'Ø'+d.D+'cm，高'+d.H+'m'},
  wall:{l:'牆',f:[['L','長 (m)'],['H','高 (m)'],['T','厚 (cm)']],v:d=>d.L*d.H*d.T/100,d:d=>'長'+d.L+'m×高'+d.H+'m×厚'+d.T+'cm'},
  other:{l:'直接填',f:[['V','體積 (m³)']],v:d=>d.V,d:d=>d.V+'m³'}
};
const rowN=r=>(r.n===''||r.n==null)?1:num(r.n);
function concVol(r){const K=CK[r.k];if(!K)return 0;const d={};K.f.forEach(([k])=>d[k]=num(r[k]));const v=K.v(d)*rowN(r);return v>0&&isFinite(v)?v:0}
function concDim(r){const K=CK[r.k];if(!K)return '';const d={};K.f.forEach(([k])=>d[k]=num(r[k]));return K.d(d)}
function concrete(rows,waste=5,truck=6){
  const vols=(rows||[]).map(concVol),net=vols.reduce((a,b)=>a+b,0),total=net*(1+num(waste)/100),tk=num(truck);
  const trucks=tk>0&&total>0?Math.ceil(r4(total/tk)):0;
  return {vols:vols.map(r4),net:r4(net),total:r4(total),order:Math.ceil(r4(total)*2)/2,trucks,last:trucks?r4(total-(trucks-1)*tk):0};
}

/* 電線壓降（銅線）：e = K·L·I /(1000·A)，K：單相二線 35.6、三相三線 30.8、單相三線/三相四線 17.8（對中性線） */
const VDK={'1P2W':35.6,'1P3W':17.8,'3P3W':30.8,'3P4W':17.8};
const VDS=[['1P2W','單相二線'],['1P3W','單相三線'],['3P3W','三相三線'],['3P4W','三相四線']];
const WIRES=[['1.6mm 單線',2.01],['2.0mm 單線',3.14],['3.5mm²',3.5],['5.5mm²',5.5],['8mm²',8],['14mm²',14],['22mm²',22],['30mm²',30],['38mm²',38],['50mm²',50],['60mm²',60],['80mm²',80],['100mm²',100],['125mm²',125],['150mm²',150],['200mm²',200],['250mm²',250],['325mm²',325]];
function vdrop(sys,V,L,I,A){const k=VDK[sys]||35.6,a=num(A);if(a<=0)return {e:0,pct:0};const e=k*num(L)*num(I)/(1000*a);return {e:r4(e),pct:num(V)>0?r4(e/num(V)*100):0}}
function minWire(sys,V,L,I,lim=3){return WIRES.find(([,a])=>vdrop(sys,V,L,I,a).pct<=lim)||null}

/* 坡度：高差 cm、水平距離 m */
function slope(riseCm,runM){const r=num(riseCm)/100,l=num(runM);if(l<=0)return {pct:0,ratio:0,deg:0};return {pct:r4(r/l*100),ratio:r>0?r4(l/r):0,deg:r4(Math.atan(r/l)*180/Math.PI)}}

/* 熱指數（NOAA，Rothfusz 迴歸＋修正），輸入 °C、RH% → °C */
function heatIndex(c,rh){
  const t=num(c)*9/5+32,R=num(rh);
  let hi=.5*(t+61+(t-68)*1.2+R*.094);
  if((hi+t)/2>=80){
    hi=-42.379+2.04901523*t+10.14333127*R-.22475541*t*R-.00683783*t*t-.05481717*R*R+.00122874*t*t*R+.00085282*t*R*R-.00000199*t*t*R*R;
    if(R<13&&t>=80&&t<=112)hi-=((13-R)/4)*Math.sqrt((17-Math.abs(t-95))/17);
    else if(R>85&&t>=80&&t<=87)hi+=((R-85)/10)*((87-t)/5);
  }
  return r2((hi-32)*5/9);
}
const HEAT=[
  {max:27,lv:'正常',cls:'ok',tips:['一般作業即可，仍應定時補充水分。']},
  {max:32,lv:'注意',cls:'blue',tips:['長時間作業可能疲勞，每 20～30 分鐘補充 150～250 mL 水分。','設置遮陽休息區；重體力作業建議每小時休息 15 分鐘。']},
  {max:41,lv:'特別注意',cls:'or',tips:['可能發生熱痙攣、熱衰竭。','建議每小時作業 45 分鐘、休息 15 分鐘；重體力作業作業 30 分、休息 30 分。','主動提供水及電解質，主管巡視勞工身體狀況。']},
  {max:54,lv:'危險',cls:'red',tips:['容易發生熱衰竭，持續作業可能中暑。','建議每小時作業 30 分鐘、休息 30 分鐘，避開 11～14 時戶外重體力作業。','採兩人一組互相照看，新進及復工人員減量作業。']},
  {max:1e9,lv:'極度危險',cls:'red',tips:['中暑風險極高。','停止戶外重體力作業；必要作業每小時作業不超過 15 分鐘，並指派專人監看。','備妥降溫設備與緊急送醫聯絡。']}
];
const heatLevel=hi=>HEAT.find(h=>hi<h.max);

/* 吊掛：mode 'h' = 吊索與水平面夾角 α → T = W/(n·sinα)；mode 'v' = 兩吊索間夾角 θ → T = W/(n·cos(θ/2)) */
function slingTension(W,n,ang,mode){
  W=num(W);n=Math.max(1,Math.round(num(n)));ang=num(ang);
  const f=mode==='v'?Math.cos(ang/2*Math.PI/180):Math.sin(ang*Math.PI/180);
  if(!(f>1e-6))return {T:Infinity,k:Infinity,ok:false};
  return {T:r4(W/(n*f)),k:r4(1/f),ok:true};
}

T._test={cnNum,cnInt,tailNum,parseLabor,parseMat,normLoc,laborStats,inventory,UC,convert,CK,concVol,concrete,vdrop,minWire,WIRES,slope,heatIndex,heatLevel,slingTension};
if(typeof document==='undefined')return;   // Node 測試只需要上面的純函式

/* ================= 共用介面 ================= */
const IC=G.IC;
const today=()=>G.dkey(Date.now());
const month=()=>G.mkey(Date.now());
const fmt=(n,d=2)=>isFinite(n)?Number(n).toLocaleString('zh-TW',{maximumFractionDigits:d}):'—';
const fmtS=n=>{if(!isFinite(n))return '—';if(n===0)return '0';const a=Math.abs(n);return a>=1000?fmt(n,2):a>=1?fmt(n,4):String(+n.toPrecision(5))};
const dShort=d=>{if(!d)return '';const [y,m,dd]=d.split('-');const w=G.WK[new Date(+y,+m-1,+dd).getDay()];return +m+'/'+ +dd+'（'+w+'）'};
const dSlash=d=>String(d||'').replace(/-/g,'/');
const byDate=(a,b)=>(b.date||'').localeCompare(a.date||'')||(b.t||0)-(a.t||0);
const byDateAsc=(a,b)=>-byDate(a,b);
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;

/* 工程範圍：本工程 / 全部工程 */
const ST={all:!!G.LS.get('toolsAll',false)};
const pname=pid=>(G.proj(pid)||{}).name||'（已刪除的工程）';
const recs=type=>G.records(type,ST.all?null:G.S.active);
const ptag=r=>ST.all?'・'+pname(r.pid):'';
const scopeName=()=>ST.all?'全部工程':((G.cur()||{}).name||'');
function scopeHTML(){const p=G.cur()||{};return '<div class="chips tl-sc"><button type="button" class="chip '+(ST.all?'':'on')+'" data-scope="0">本工程：'+E(p.name||'')+'</button><button type="button" class="chip '+(ST.all?'on':'')+'" data-scope="1">全部工程</button></div>'}
function bindScope(root,re){root.querySelectorAll('[data-scope]').forEach(b=>b.onclick=()=>{ST.all=b.dataset.scope==='1';G.LS.set('toolsAll',ST.all);re()})}
async function saveRec(type,data,date,old){
  const r=old?{...old,date,data}:{id:G.uid(),type,pid:G.S.active,t:Date.now(),date,data};
  await G.db.put('r',r);return r;
}
async function delRec(r,what='這筆紀錄'){if(!await G.ask('刪除'+what+'？','刪除','刪除後無法復原'))return false;await G.db.del('r',r.id);G.toast('已刪除');return true}
const recent=(list,k,n=8)=>[...new Set(list.map(r=>String((r.data||{})[k]||'').trim()).filter(Boolean))].slice(0,n);
async function xls(sheets,name){G.busy('產生 Excel…');try{const b=await G.xlsx.make(sheets);G.busy(false);await G.out(b,G.safeName(name)+'.xlsx')}catch(e){console.error(e);G.toast('匯出失敗：'+e.message)}finally{G.busy(false)}}
const segHTML=(items,cur,attr)=>'<div class="seg tl-tabs">'+items.map(([v,l])=>'<button type="button" '+attr+'="'+v+'" class="'+(v===cur?'on':'')+'">'+l+'</button>').join('')+'</div>';
const custom=(key,base)=>[...base,...G.LS.get(key,[]).filter(x=>!base.includes(x))];
const addCustom=key=>v=>{const a=G.LS.get(key,[]);if(!a.includes(v)){a.push(v);G.LS.set(key,a)}};

/* ---- 小表單產生器 ----
   field {k, l, type:'text'|'date'|'num'|'chips'|'seg'|'area', opts, step, recent, ph, custom, onAdd, half} */
function fOne(f,v){
  const val=v[f.k]??f.def??'',L='<label class="l">'+E(f.l)+'</label>';
  switch(f.type){
    case 'date':return L+'<input type="date" data-k="'+f.k+'" value="'+E(val)+'">';
    case 'num':return L+'<div class="tl-step"><button type="button" class="btn line sm" data-st="-" aria-label="減少">−</button><input type="number" inputmode="decimal" step="any" data-k="'+f.k+'" data-num="1" data-step="'+(f.step||1)+'" value="'+E(val)+'"><button type="button" class="btn line sm" data-st="+" aria-label="增加">＋</button></div>';
    case 'chips':case 'seg':{const opts=[...f.opts];if(val!==''&&!opts.includes(String(val)))opts.push(String(val));
      const seg=f.type==='seg';
      return L+'<div class="'+(seg?'seg':'chips')+'" data-c="'+f.k+'">'+opts.map(o=>'<button type="button" class="'+(seg?'':'chip ')+(String(o)===String(val)?'on':'')+'" data-v="'+E(o)+'">'+E(o)+'</button>').join('')+(f.custom?'<button type="button" class="chip tl-add" data-add="1">＋其他</button>':'')+'</div>'}
    case 'area':return L+'<textarea data-k="'+f.k+'" placeholder="'+E(f.ph||'')+'">'+E(val)+'</textarea>';
    default:return L+'<input type="text" data-k="'+f.k+'" value="'+E(val)+'" placeholder="'+E(f.ph||'')+'">'+(f.recent&&f.recent.length?'<div class="recent" data-r="'+f.k+'">'+f.recent.map(x=>'<button type="button">'+E(x)+'</button>').join('')+'</div>':'');
  }
}
function fHTML(fs,v){let h='';for(let i=0;i<fs.length;i++){const f=fs[i];if(f.half&&fs[i+1]&&fs[i+1].half){h+='<div class="g2"><div>'+fOne(f,v)+'</div><div>'+fOne(fs[i+1],v)+'</div></div>';i++}else h+=fOne(f,v)}return h}
function bindForm(root,fs){
  const by=k=>fs.find(f=>f.k===k)||{l:''};
  const pick=(c,v)=>c.querySelectorAll('[data-v]').forEach(x=>x.classList.toggle('on',x.dataset.v===v));
  const addChip=(c,v)=>{let x=[...c.querySelectorAll('[data-v]')].find(x=>x.dataset.v===v);
    if(!x){x=document.createElement('button');x.type='button';x.className=c.classList.contains('seg')?'':'chip';x.dataset.v=v;x.textContent=v;c.insertBefore(x,c.querySelector('[data-add]'))}pick(c,v)};
  root.addEventListener('click',async e=>{
    const b=e.target.closest('button');if(!b||!root.contains(b))return;
    if(b.dataset.st){const i=b.parentNode.querySelector('input'),st=+i.dataset.step||1;let v=num(i.value)+(b.dataset.st==='+'?st:-st);if(v<0)v=0;i.value=r4(v);i.dispatchEvent(new Event('input',{bubbles:true}));return}
    const c=b.closest('[data-c]');
    if(c&&b.dataset.add){const f=by(c.dataset.c);const v=await G.input('其他'+f.l.replace(/（.*）/,''),{placeholder:'請輸入',clear:false});if(v){addChip(c,v);f.onAdd&&f.onAdd(v)}return}
    if(c&&b.dataset.v!=null){pick(c,b.dataset.v);root.dispatchEvent(new CustomEvent('fchange',{detail:c.dataset.c}));return}
    const rc=b.closest('[data-r]');if(rc){const i=root.querySelector('[data-k="'+rc.dataset.r+'"]');if(i){i.value=b.textContent;i.dispatchEvent(new Event('input',{bubbles:true}))}}
  });
  return {root,
    get(){const o={};root.querySelectorAll('[data-k]').forEach(i=>o[i.dataset.k]=i.dataset.num?num(i.value):i.value.trim());
      root.querySelectorAll('[data-c]').forEach(c=>{const x=c.querySelector('.on[data-v]');o[c.dataset.c]=x?x.dataset.v:''});return o},
    set(v){for(const k in v){if(v[k]==null)continue;const i=root.querySelector('[data-k="'+k+'"]');if(i){i.value=v[k];continue}
      const c=root.querySelector('[data-c="'+k+'"]');if(c&&v[k]!=='')addChip(c,String(v[k]))}}};
}
/* 下方表單視窗 */
function formSheet(title,fs,vals,o={}){
  const s=G.sheet('<h3>'+E(title)+'</h3>'+(o.top||'')+'<div class="tl-f">'+fHTML(fs,vals)+'</div><div class="g2" style="margin-top:16px">'+
    (o.onDel?'<button class="btn red" type="button" data-a="del">'+IC.trash+'刪除</button>':'<button class="btn line" type="button" data-a="x">取消</button>')+
    '<button class="btn pri" type="button" data-a="ok">'+IC.check+E(o.ok||'儲存')+'</button></div>');
  const f=bindForm(s.querySelector('.tl-f'),fs);
  s.querySelector('[data-a=ok]').onclick=async()=>{if(await o.onSave(f.get())!==false)s.close()};
  const d=s.querySelector('[data-a=del]');if(d)d.onclick=async()=>{if(await o.onDel())s.close()};
  const x=s.querySelector('[data-a=x]');if(x)x.onclick=()=>s.close();
  return {s,f};
}

/* ---- 語音／整句輸入 ---- */
function voiceHTML(ex){
  return SR?'<button type="button" class="btn blue full" data-voice="1">'+IC.mic+'語音輸入</button><p class="hint">例：「'+E(ex)+'」。說完會先給您確認，再填進下面表單。</p>'
    :'<p class="hint">這支手機的瀏覽器不支援直接語音辨識。可以按「整句輸入」，再用鍵盤上的麥克風說一整句。</p><button type="button" class="btn line sm full" data-voice="1" style="margin-top:8px">'+IC.edit+'整句輸入</button>';
}
function voiceSheet(ex,parse,show,apply){
  let rec=null;
  const o=G.sheet('<h3>'+(SR?'語音輸入':'整句輸入')+'</h3><p class="hint">'+(SR?'按「開始說話」，說完會自動停止。':'點下面的框，按鍵盤上的麥克風說話。')+'例：「'+E(ex)+'」</p>'+
    '<textarea id="vt" style="min-height:76px;margin-top:10px" placeholder="辨識的文字會出現在這裡，也可以直接修改"></textarea><div class="tl-prev" id="vp"></div>'+
    '<div class="g2" style="margin-top:14px">'+(SR?'<button type="button" class="btn blue tl-mic" id="vg">'+IC.mic+'開始說話</button>':'<button type="button" class="btn line" id="vc">取消</button>')+
    '<button type="button" class="btn pri" id="vo">'+IC.check+'填入表單</button></div>',{onClose:()=>{try{rec&&rec.abort()}catch(e){}}});
  const ta=o.querySelector('#vt'),pv=o.querySelector('#vp');
  const upd=()=>{const t=ta.value.trim();pv.innerHTML=t?show(parse(t)):''};
  ta.oninput=upd;
  const b=o.querySelector('#vg');
  const start=()=>{
    if(rec){try{rec.stop()}catch(e){}return}
    try{rec=new SR()}catch(e){G.toast('無法啟動語音辨識');return}
    rec.lang='zh-TW';rec.interimResults=true;rec.continuous=false;rec.maxAlternatives=1;
    ta.value='';upd();b.classList.add('on');b.lastChild.textContent='聆聽中…按此停止';
    rec.onresult=e=>{let t='';for(const r of e.results)t+=r[0].transcript;ta.value=t;upd()};
    rec.onerror=e=>{if(e.error!=='aborted')G.toast({'not-allowed':'沒有麥克風權限，請到瀏覽器設定允許','service-not-allowed':'沒有麥克風權限，請到瀏覽器設定允許','no-speech':'沒有聽到聲音，請再說一次','network':'語音辨識需要網路','audio-capture':'找不到麥克風'}[e.error]||'語音辨識失敗：'+e.error)};
    rec.onend=()=>{rec=null;b.classList.remove('on');b.lastChild.textContent='重說'};
    try{rec.start()}catch(e){rec=null;b.classList.remove('on');G.toast('無法啟動語音辨識')}
  };
  if(b){b.onclick=start;setTimeout(start,250)}else setTimeout(()=>ta.focus(),80);
  const c=o.querySelector('#vc');if(c)c.onclick=()=>o.close();
  o.querySelector('#vo').onclick=()=>{const t=ta.value.trim();if(!t){G.toast('還沒有內容');return}apply(parse(t));o.close();G.toast('已填入，請確認後按「儲存」')};
}
const pv=(l,v)=>v==null||v===''?'':'<span class="pill">'+E(l)+'：'+E(v)+'</span>';

/* ================= 1. 點工紀錄 ================= */
const trades=()=>custom('trades',TRADES);
function laborFields(all){return [
  {k:'date',l:'日期',type:'date'},
  {k:'name',l:'姓名',recent:recent(all,'name',12),ph:'師傅姓名'},
  {k:'trade',l:'工種',type:'chips',opts:trades(),custom:1,onAdd:addCustom('trades')},
  {k:'hours',l:'工時（小時）',type:'num',step:.5,half:1},
  {k:'ot',l:'加班（小時）',type:'num',step:.5,half:1},
  {k:'loc',l:'地點',recent:recent(all,'loc'),ph:'例：B1 停車場'},
  {k:'work',l:'工作內容',recent:recent(all,'work'),ph:'例：配管'},
  {k:'vendor',l:'廠商',recent:recent(all,'vendor')}]}
const laborData=v=>({name:v.name,trade:v.trade,hours:num(v.hours),ot:num(v.ot),loc:v.loc,work:v.work,vendor:v.vendor});
const showLabor=p=>pv('姓名',p.name)+pv('工種',p.trade)+pv('工時',p.hours)+pv('加班',p.ot)+pv('地點',p.loc)+pv('內容',p.work)+pv('廠商',p.vendor)||'<span class="hint">聽不出內容，請再說一次</span>';

async function openLabor(){
  const F=G.full('點工紀錄');
  const st={v:'add',m:month()};
  let draft={date:today(),hours:8,ot:0,trade:TRADES[0]},fm=null;
  const draw=async()=>{
    if(fm&&F.body.contains(fm.root))draft=fm.get();fm=null;
    const all=await recs('labor');
    const list=all.filter(r=>(r.date||'').slice(0,7)===st.m).sort(byDate);
    const fs=laborFields(all);
    let h=scopeHTML()+segHTML([['add','登錄'],['stat','月統計']],st.v,'data-v2');
    if(st.v==='add')h+='<div class="card tl-form" style="margin-top:12px">'+voiceHTML('王小明 水電 八小時 加班兩小時 B1 配管')+'<div class="tl-f">'+fHTML(fs,draft)+'</div><button type="button" class="btn pri full" style="margin-top:16px" data-save="1">'+IC.check+'儲存</button></div>';
    h+='<div class="tl-bar"><input type="month" data-m="1" value="'+st.m+'"><button type="button" class="btn line sm" data-x="1">'+IC.excel+'匯出 Excel</button></div>';
    h+=st.v==='add'?laborList(list):laborStatHTML(list);
    F.body.innerHTML=h;
    bindScope(F.body,draw);
    F.body.querySelectorAll('[data-v2]').forEach(b=>b.onclick=()=>{st.v=b.dataset.v2;draw()});
    F.body.querySelector('[data-m]').onchange=e=>{if(e.target.value){st.m=e.target.value;draw()}};
    F.body.querySelector('[data-x]').onclick=()=>list.length?exportLabor(list,st.m):G.toast('這個月沒有紀錄');
    F.body.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>editLabor(list.find(r=>r.id===b.dataset.id),draw));
    const card=F.body.querySelector('.tl-form');
    if(card){
      fm=bindForm(card.querySelector('.tl-f'),fs);
      card.querySelector('[data-voice]').onclick=()=>voiceSheet('王小明 水電 八小時 加班兩小時 B1 配管',t=>parseLabor(t,trades()),showLabor,p=>{fm.set(p);card.scrollIntoView({behavior:'smooth',block:'start'})});
      card.querySelector('[data-save]').onclick=async()=>{
        const v=fm.get();if(!v.name){G.toast('請輸入姓名');return}if(!v.date){G.toast('請選日期');return}
        await saveRec('labor',laborData(v),v.date);G.toast('已儲存：'+v.name);
        draft={...v,name:''};fm=null;st.m=v.date.slice(0,7);draw();
      };
    }
  };
  draw();
}
function laborList(list){
  if(!list.length)return '<div class="empty">這個月還沒有點工紀錄</div>';
  const s=laborStats(list),by={};list.forEach(r=>(by[r.date]=by[r.date]||[]).push(r));
  return s.days.map(d=>'<div class="tl-gh"><b>'+dShort(d.date)+'</b><span>'+d.people+' 人・'+fmt(d.hours)+' 小時'+(d.ot?'・加班 '+fmt(d.ot):'')+'</span></div><div class="list">'+
    by[d.date].map(r=>{const x=r.data;return '<button type="button" class="item" data-id="'+r.id+'"><div><div class="t">'+E(x.name)+' <span class="pill">'+E(x.trade||'')+'</span></div><div class="s">'+fmt(x.hours)+' 小時'+(x.ot?'・加班 '+fmt(x.ot):'')+(x.loc?'・'+E(x.loc):'')+(x.work?'・'+E(x.work):'')+(x.vendor?'・'+E(x.vendor):'')+E(ptag(r))+'</div></div><span class="r">'+IC.edit+'</span></button>'}).join('')+'</div>').join('')+
    '<p class="hint" style="margin-top:14px">本月合計 '+list.length+' 筆，'+fmt(list.reduce((a,r)=>a+num(r.data.hours),0))+' 小時，加班 '+fmt(list.reduce((a,r)=>a+num(r.data.ot),0))+' 小時</p>';
}
function laborStatHTML(list){
  if(!list.length)return '<div class="empty">這個月還沒有點工紀錄</div>';
  const s=laborStats(list);
  return '<div class="card"><h3>依人員</h3><table class="t"><tr><th>姓名</th><th>工種</th><th class="n">天數</th><th class="n">工時</th><th class="n">加班</th></tr>'+
    s.people.map(p=>'<tr><td>'+E(p.name)+'</td><td>'+E(p.trades)+'</td><td class="n">'+p.days+'</td><td class="n">'+fmt(p.hours)+'</td><td class="n">'+fmt(p.ot)+'</td></tr>').join('')+'</table></div>'+
    '<div class="card"><h3>依工種</h3><table class="t"><tr><th>工種</th><th class="n">人數</th><th class="n">人天</th><th class="n">工時</th><th class="n">加班</th></tr>'+
    s.trades.map(t=>'<tr><td>'+E(t.trade)+'</td><td class="n">'+t.people+'</td><td class="n">'+t.mandays+'</td><td class="n">'+fmt(t.hours)+'</td><td class="n">'+fmt(t.ot)+'</td></tr>').join('')+'</table></div>';
}
async function editLabor(r,after){
  if(!r)return;const fs=laborFields(await recs('labor'));
  formSheet('修改點工紀錄',fs,{date:r.date,...r.data},{
    onSave:async v=>{if(!v.name){G.toast('請輸入姓名');return false}await saveRec('labor',laborData(v),v.date,r);G.toast('已更新');after()},
    onDel:async()=>{if(await delRec(r)){after();return true}return false}});
}
function exportLabor(list,m){
  const asc=[...list].sort(byDateAsc),s=laborStats(list),all=ST.all,sh=list.reduce((a,r)=>a+num(r.data.hours),0),so=list.reduce((a,r)=>a+num(r.data.ot),0);
  const B=v=>({v,b:true});
  return xls([
    {name:'明細',title:scopeName()+' 點工紀錄 '+m,header:['日期','姓名','工種','工時','加班','地點','工作內容','廠商',...(all?['工程']:[])],
     rows:asc.map(r=>{const d=r.data;return [r.date,d.name||'',d.trade||'',num(d.hours),num(d.ot),d.loc||'',d.work||'',d.vendor||'',...(all?[pname(r.pid)]:[])]}),
     foot:[[B('合計'),B(list.length+' 筆'),'',B(r4(sh)),B(r4(so))]],widths:[12,10,8,7,7,16,26,16,18]},
    {name:'月統計',title:scopeName()+' 點工月統計 '+m,header:['姓名','工種','出工天數','正常工時','加班時數','合計時數'],
     rows:[...s.people.map(p=>[p.name,p.trades,p.days,p.hours,p.ot,r4(p.hours+p.ot)]),[],
       [B('工種'),B('人數'),B('人天'),B('正常工時'),B('加班時數'),B('合計時數')],
       ...s.trades.map(t=>[t.trade,t.people,t.mandays,t.hours,t.ot,r4(t.hours+t.ot)])],
     widths:[14,16,10,10,10,10]}
  ],scopeName()+'_點工紀錄_'+m);
}

/* ================= 2. 電動工具清冊 ================= */
const TST=['正常','維修中','遺失','報廢'],TCLS={'正常':'ok','維修中':'blue','遺失':'red','報廢':''};
function toolFields(all){return [
  {k:'name',l:'工具名稱',recent:recent(all,'name',12),ph:'例：電鑽、砂輪機'},
  {k:'qty',l:'數量',type:'num',step:1,half:1},
  {k:'code',l:'編號',ph:'例：T-001',half:1},
  {k:'status',l:'狀態',type:'chips',opts:TST},
  {k:'keeper',l:'保管人',recent:recent(all,'keeper')},
  {k:'check',l:'最後檢查日',type:'date'},
  {k:'note',l:'備註'}]}
const toolData=v=>({name:v.name,qty:num(v.qty),code:v.code,status:v.status||'正常',keeper:v.keeper,check:v.check,note:v.note});
async function openTool(){
  const F=G.full('電動工具清冊');const st={f:'全部',q:''};
  const draw=async()=>{
    const all=(await recs('tool')).slice().sort((a,b)=>(a.data.code||'').localeCompare(b.data.code||'','zh-TW')||(a.data.name||'').localeCompare(b.data.name||'','zh-TW'));
    const cnt=s=>all.filter(r=>r.data.status===s).length;
    const q=st.q.toLowerCase();
    const list=all.filter(r=>(st.f==='全部'||r.data.status===st.f)&&(!q||[r.data.name,r.data.code,r.data.keeper,r.data.note].join(' ').toLowerCase().includes(q)));
    const old=G.dkey(Date.now()-30*864e5);
    F.body.innerHTML=scopeHTML()+'<div class="g2" style="margin-bottom:12px"><button type="button" class="btn pri" data-add="1">'+IC.plus+'新增工具</button><button type="button" class="btn line" data-x="1">'+IC.excel+'匯出 Excel</button></div>'+
      '<div class="chips" style="margin-bottom:10px">'+['全部',...TST].map(s=>'<button type="button" class="chip '+(s===st.f?'on':'')+'" data-f="'+s+'">'+s+' '+(s==='全部'?all.length:cnt(s))+'</button>').join('')+'</div>'+
      '<input type="search" data-q="1" placeholder="搜尋名稱、編號、保管人" value="'+E(st.q)+'" style="margin-bottom:12px">'+
      (list.length?'<div class="list">'+list.map(r=>{const d=r.data;return '<button type="button" class="item" data-id="'+r.id+'"><div><div class="t">'+E(d.name)+' <span class="tl-q">×'+fmt(d.qty)+'</span></div><div class="s">'+[d.code,d.keeper&&'保管：'+d.keeper,d.check&&'檢查：'+dSlash(d.check)].filter(Boolean).map(E).join('・')+E(ptag(r))+
        (d.status==='正常'&&(!d.check||d.check<old)?' <span class="pill red">超過30天未檢查</span>':'')+'</div></div><span class="r"><span class="pill '+(TCLS[d.status]||'')+'">'+E(d.status)+'</span></span></button>'}).join('')+'</div>'
        :'<div class="empty">'+(all.length?'沒有符合的工具':'還沒有工具，按「新增工具」開始建立清冊')+'</div>');
    bindScope(F.body,draw);
    F.body.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{st.f=b.dataset.f;draw()});
    const qi=F.body.querySelector('[data-q]');qi.onchange=()=>{st.q=qi.value.trim();draw()};qi.onkeydown=e=>{if(e.key==='Enter')qi.blur()};
    F.body.querySelector('[data-add]').onclick=()=>formSheet('新增工具',toolFields(all),{qty:1,status:'正常',check:today()},{onSave:async v=>{if(!v.name){G.toast('請輸入工具名稱');return false}await saveRec('tool',toolData(v),today());G.toast('已新增');draw()}});
    F.body.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>{const r=all.find(x=>x.id===b.dataset.id);
      const {s,f}=formSheet('修改工具',toolFields(all),r.data,{top:'<button type="button" class="btn line sm full" data-today="1" style="margin-bottom:6px">'+IC.check+'今天檢查過（更新檢查日）</button>',
        onSave:async v=>{if(!v.name){G.toast('請輸入工具名稱');return false}await saveRec('tool',toolData(v),r.date||today(),r);G.toast('已更新');draw()},
        onDel:async()=>{if(await delRec(r,'這項工具')){draw();return true}return false}});
      s.querySelector('[data-today]').onclick=()=>{f.set({check:today()});G.toast('檢查日已改成今天，記得按儲存')}});
    F.body.querySelector('[data-x]').onclick=()=>{if(!all.length)return G.toast('沒有資料');
      xls([{name:'電動工具清冊',title:scopeName()+' 電動工具清冊',sub:'匯出日期：'+G.fDate(Date.now()),header:['編號','名稱','數量','狀態','保管人','最後檢查日','備註',...(ST.all?['工程']:[])],
        rows:all.map(r=>{const d=r.data;return [d.code||'',d.name||'',num(d.qty),d.status||'',d.keeper||'',dSlash(d.check),d.note||'',...(ST.all?[pname(r.pid)]:[])]}),
        foot:[[{v:'合計',b:true},{v:all.length+' 項',b:true},{v:r4(all.reduce((a,r)=>a+num(r.data.qty),0)),b:true}]],widths:[10,18,7,9,12,12,24,18]}],scopeName()+'_電動工具清冊_'+today())};
  };
  draw();
}

/* ================= 3. 材料進出 ================= */
const MUNITS=['支','米','捲','個','包','箱','組','只','片','式'];
const munits=()=>custom('units',MUNITS);
function matFields(all){return [
  {k:'date',l:'日期',type:'date',half:1},
  {k:'dir',l:'進／出',type:'seg',opts:['進','出'],half:1},
  {k:'name',l:'材料名稱',recent:recent(all,'name',12),ph:'例：PVC管'},
  {k:'spec',l:'規格',recent:recent(all,'spec',10),ph:'例：4分、2.0mm'},
  {k:'unit',l:'單位',type:'chips',opts:munits(),custom:1,onAdd:addCustom('units')},
  {k:'qty',l:'數量',type:'num',step:1},
  {k:'who',l:'廠商／領用人',recent:recent(all,'who')},
  {k:'note',l:'備註'}]}
const matData=v=>({dir:v.dir||'進',name:v.name,spec:v.spec,unit:v.unit,qty:num(v.qty),who:v.who,note:v.note});
const showMat=p=>pv('進出',p.dir)+pv('材料',p.name)+pv('規格',p.spec)+pv('數量',p.qty)+pv('單位',p.unit)+pv('廠商／領用人',p.who)||'<span class="hint">聽不出內容，請再說一次</span>';
async function openMat(){
  const F=G.full('材料進出');const st={v:'add',m:month(),q:''};
  let draft={date:today(),dir:'進',qty:1,unit:'支'},fm=null;
  const EX='進 PVC管 四分 二十支';
  const draw=async()=>{
    if(fm&&F.body.contains(fm.root))draft=fm.get();fm=null;
    const all=await recs('mat'),fs=matFields(all);
    const list=all.filter(r=>(r.date||'').slice(0,7)===st.m).sort(byDate);
    let h=scopeHTML()+segHTML([['add','登錄／明細'],['inv','庫存']],st.v,'data-v2');
    if(st.v==='add'){
      h+='<div class="card tl-form" style="margin-top:12px">'+voiceHTML(EX+'／出 電線 2.0 五捲')+'<div class="tl-f">'+fHTML(fs,draft)+'</div><button type="button" class="btn pri full" style="margin-top:16px" data-save="1">'+IC.check+'儲存</button></div>';
      h+='<div class="tl-bar"><input type="month" data-m="1" value="'+st.m+'"><button type="button" class="btn line sm" data-x="1">'+IC.excel+'匯出 Excel</button></div>';
      if(!list.length)h+='<div class="empty">這個月還沒有材料進出紀錄</div>';
      else{const by={};list.forEach(r=>(by[r.date]=by[r.date]||[]).push(r));
        h+=Object.keys(by).map(d=>'<div class="tl-gh"><b>'+dShort(d)+'</b><span>'+by[d].length+' 筆</span></div><div class="list">'+by[d].map(r=>{const x=r.data;
          return '<button type="button" class="item" data-id="'+r.id+'"><span class="pill '+(x.dir==='出'?'red':'ok')+'">'+E(x.dir||'進')+'</span><div><div class="t">'+E(x.name)+(x.spec?' <small>'+E(x.spec)+'</small>':'')+'</div><div class="s">'+(x.who?E(x.who):'')+(x.note?'・'+E(x.note):'')+E(ptag(r))+'</div></div><span class="r tl-q">'+(x.dir==='出'?'−':'+')+fmt(x.qty)+' '+E(x.unit||'')+'</span></button>'}).join('')+'</div>').join('');}
    }else{
      const inv=inventory(all),q=st.q.toLowerCase(),il=inv.filter(x=>!q||(x.name+' '+x.spec).toLowerCase().includes(q));
      h+='<div class="tl-bar" style="margin-top:12px"><input type="search" data-q="1" placeholder="搜尋材料" value="'+E(st.q)+'" style="flex:1"><button type="button" class="btn line sm" data-x="1">'+IC.excel+'匯出 Excel</button></div>';
      h+=il.length?'<div class="card" style="padding:8px 10px"><table class="t"><tr><th>材料／規格</th><th class="n">進</th><th class="n">出</th><th class="n">結存</th></tr>'+il.map(x=>'<tr><td><b>'+E(x.name)+'</b>'+(x.spec?' '+E(x.spec):'')+'</td><td class="n">'+fmt(x.inQ)+'</td><td class="n">'+fmt(x.outQ)+'</td><td class="n"><b'+(x.bal<0?' style="color:var(--red)"':'')+'>'+fmt(x.bal)+'</b> '+E(x.unit)+'</td></tr>').join('')+'</table></div><p class="hint">庫存是所有日期的進料減出料（不限月份）。結存是負數表示有出料沒登記進料。</p>'
        :'<div class="empty">還沒有材料資料</div>';
    }
    F.body.innerHTML=h;
    bindScope(F.body,draw);
    F.body.querySelectorAll('[data-v2]').forEach(b=>b.onclick=()=>{st.v=b.dataset.v2;draw()});
    const mi=F.body.querySelector('[data-m]');if(mi)mi.onchange=e=>{if(e.target.value){st.m=e.target.value;draw()}};
    const qi=F.body.querySelector('[data-q]');if(qi){qi.onchange=()=>{st.q=qi.value.trim();draw()};qi.onkeydown=e=>{if(e.key==='Enter')qi.blur()}}
    F.body.querySelector('[data-x]').onclick=()=>exportMat(all,st.m);
    F.body.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>{const r=list.find(x=>x.id===b.dataset.id);
      formSheet('修改材料紀錄',fs,{date:r.date,...r.data},{onSave:async v=>{if(!v.name){G.toast('請輸入材料名稱');return false}await saveRec('mat',matData(v),v.date,r);G.toast('已更新');draw()},
        onDel:async()=>{if(await delRec(r)){draw();return true}return false}})});
    const card=F.body.querySelector('.tl-form');
    if(card){
      fm=bindForm(card.querySelector('.tl-f'),fs);
      card.querySelector('[data-voice]').onclick=()=>voiceSheet(EX,t=>parseMat(t,[...new Set([...munits(),...UNITS])]),showMat,p=>{fm.set(p);card.scrollIntoView({behavior:'smooth',block:'start'})});
      card.querySelector('[data-save]').onclick=async()=>{
        const v=fm.get();if(!v.name){G.toast('請輸入材料名稱');return}if(!v.qty){G.toast('請輸入數量');return}if(!v.date){G.toast('請選日期');return}
        await saveRec('mat',matData(v),v.date);G.toast('已儲存：'+(v.dir||'進')+' '+v.name+' '+fmt(v.qty)+(v.unit||''));
        draft={date:v.date,dir:v.dir,unit:v.unit,qty:1,who:v.who};fm=null;st.m=v.date.slice(0,7);draw();
      };
    }
  };
  draw();
}
function exportMat(all,m){
  if(!all.length)return G.toast('沒有資料');
  const list=all.filter(r=>(r.date||'').slice(0,7)===m).sort(byDateAsc),inv=inventory(all),A=ST.all;
  return xls([
    {name:'進出明細',title:scopeName()+' 材料進出明細 '+m,header:['日期','進/出','材料名稱','規格','單位','進料','出料','廠商/領用人','備註',...(A?['工程']:[])],
     rows:list.map(r=>{const d=r.data;return [r.date,d.dir||'進',d.name||'',d.spec||'',d.unit||'',d.dir==='出'?'':num(d.qty),d.dir==='出'?num(d.qty):'',d.who||'',d.note||'',...(A?[pname(r.pid)]:[])]}),widths:[12,7,18,12,7,9,9,16,20,18]},
    {name:'庫存',title:scopeName()+' 材料庫存',sub:'統計至 '+G.fDate(Date.now())+'（全部日期）',header:['材料名稱','規格','單位','累計進料','累計出料','結存','最後異動'],
     rows:inv.map(x=>[x.name,x.spec,x.unit,x.inQ,x.outQ,x.bal,dSlash(x.last)]),widths:[18,12,7,10,10,10,12]}
  ],scopeName()+'_材料進出_'+m);
}

/* ================= 4. 工程計算 ================= */
async function openCalc(start){
  const F=G.full('工程計算');
  const st={tab:'conv',cat:'len',from:'m',val:1,
    cc:null,vd:{sys:'1P2W',V:'110',L:30,I:20,A:'5.5mm²',id:null,name:''}};
  const newCC=()=>({id:null,name:'混凝土叫料 '+today(),rows:[{k:'slab',n:1}],waste:5,truck:6});
  st.cc=newCC();
  if(start){if(start.data.kind==='concrete'){st.tab='conc';st.cc={id:start.id,...JSON.parse(JSON.stringify(start.data))}}else if(start.data.kind==='vd'){st.tab='vd';st.vd={...st.vd,...start.data,id:start.id}}}
  const draw=()=>{
    F.body.innerHTML=segHTML([['conv','換算'],['conc','混凝土'],['vd','壓降'],['geo','坡度'],['hist','紀錄']],st.tab,'data-tab')+'<div class="tl-pane" style="margin-top:12px"></div>';
    F.body.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{st.tab=b.dataset.tab;draw()});
    const P=F.body.querySelector('.tl-pane');
    ({conv:paneConv,conc:paneConc,vd:paneVd,geo:paneGeo,hist:paneHist})[st.tab](P);
  };
  /* (a) 單位換算 */
  function paneConv(P){
    const C=UC[st.cat];if(!C.u.find(u=>u[0]===st.from))st.from=C.u[0][0];
    P.innerHTML='<div class="card"><div class="chips">'+Object.entries(UC).map(([k,c])=>'<button type="button" class="chip '+(k===st.cat?'on':'')+'" data-cat="'+k+'">'+c.l+'</button>').join('')+'</div>'+
      '<label class="l">數值</label><input type="number" inputmode="decimal" step="any" data-val="1" value="'+E(st.val)+'" style="font-size:24px;font-weight:900">'+
      '<label class="l">單位</label><div class="chips">'+C.u.map(([u])=>'<button type="button" class="chip '+(u===st.from?'on':'')+'" data-from="'+E(u)+'">'+E(u)+'</button>').join('')+'</div></div>'+
      '<div class="card tl-out"></div>';
    const out=P.querySelector('.tl-out');
    const upd=()=>{out.innerHTML=convert(st.cat,st.val,st.from).map(([u,v])=>'<div class="tl-kv'+(u===st.from?' tl-me':'')+'"><span>'+E(u)+'</span><b>'+fmtS(v)+'</b></div>').join('')};
    P.querySelectorAll('[data-cat]').forEach(b=>b.onclick=()=>{st.cat=b.dataset.cat;st.from=UC[st.cat].u[0][0];paneConv(P)});
    P.querySelectorAll('[data-from]').forEach(b=>b.onclick=()=>{st.from=b.dataset.from;paneConv(P)});
    P.querySelector('[data-val]').oninput=e=>{st.val=e.target.value;upd()};
    upd();
  }
  /* (b) 混凝土叫料 */
  function paneConc(P){
    const c=st.cc;
    const rowH=(r,i)=>{const K=CK[r.k]||CK.slab;return '<div class="card tl-crow" data-i="'+i+'"><button type="button" class="tl-x" data-del="'+i+'" aria-label="刪除這列">'+IC.x+'</button>'+
      '<div class="chips" style="padding-right:40px">'+Object.entries(CK).map(([k,o])=>'<button type="button" class="chip '+(k===r.k?'on':'')+'" data-kind="'+k+'">'+o.l+'</button>').join('')+'</div>'+
      '<div class="g3">'+K.f.map(([k,l])=>'<div><label class="l">'+l+'</label><input type="number" inputmode="decimal" step="any" data-f="'+k+'" value="'+E(r[k]??'')+'"></div>').join('')+
      '<div><label class="l">數量</label><input type="number" inputmode="numeric" step="1" data-f="n" value="'+E(r.n??1)+'"></div></div>'+
      '<div class="row" style="margin-top:10px"><input type="text" data-f="nm" placeholder="位置（例：2F 樓版）" value="'+E(r.nm||'')+'" style="flex:1"><b class="tl-v" style="flex:none;font-size:18px"></b></div></div>'};
    P.innerHTML='<div class="card"><label class="l">名稱</label><input type="text" data-name="1" value="'+E(c.name)+'"><p class="hint">長度用公尺 (m)，厚度、斷面用公分 (cm)。</p></div>'+
      c.rows.map(rowH).join('')+
      '<button type="button" class="btn line full" data-addrow="1" style="margin-bottom:14px">'+IC.plus+'加一列構件</button>'+
      '<div class="card"><div class="g2"><div><label class="l">損耗 %</label><input type="number" inputmode="decimal" step="any" data-w="1" value="'+E(c.waste)+'"></div><div><label class="l">每車 m³</label><input type="number" inputmode="decimal" step="any" data-t="1" value="'+E(c.truck)+'"></div></div>'+
      '<div class="tl-res" data-res="1"></div></div>'+
      '<div class="g2"><button type="button" class="btn pri" data-save="1">'+IC.check+(c.id?'儲存修改':'儲存')+'</button><button type="button" class="btn line" data-x="1">'+IC.excel+'匯出 Excel</button></div>'+
      (c.id?'<button type="button" class="btn line full" data-new="1" style="margin-top:10px">'+IC.plus+'開新的計算</button>':'');
    const upd=()=>{const R=concrete(c.rows,c.waste,c.truck);
      P.querySelectorAll('.tl-crow').forEach((el,i)=>{el.querySelector('.tl-v').textContent=fmt(R.vols[i]||0,3)+' m³'});
      P.querySelector('[data-res]').innerHTML='<div class="tl-kv"><span>淨體積</span><b>'+fmt(R.net,3)+' m³</b></div><div class="tl-kv"><span>含損耗 '+fmt(num(c.waste))+'%</span><b>'+fmt(R.total,3)+' m³</b></div>'+
        '<div class="tl-kv"><span>建議叫料（取 0.5 m³）</span><b>'+fmt(R.order,1)+' m³</b></div><div class="tl-kv"><span>車次（每車 '+fmt(num(c.truck))+' m³）</span><b class="big">'+R.trucks+' 車</b></div>'+
        (R.trucks>1?'<p class="hint">最後一車約 '+fmt(R.last,2)+' m³</p>':'')};
    P.oninput=e=>{const t=e.target,row=t.closest('.tl-crow');
      if(row&&t.dataset.f){const r=c.rows[+row.dataset.i];r[t.dataset.f]=t.dataset.f==='nm'?t.value:t.value;}
      else if(t.dataset.name)c.name=t.value;else if(t.dataset.w)c.waste=t.value;else if(t.dataset.t)c.truck=t.value;
      upd()};
    P.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>{const i=+b.closest('.tl-crow').dataset.i;c.rows[i].k=b.dataset.kind;paneConc(P)});
    P.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{c.rows.splice(+b.dataset.del,1);if(!c.rows.length)c.rows.push({k:'slab',n:1});paneConc(P)});
    P.querySelector('[data-addrow]').onclick=()=>{const l=c.rows[c.rows.length-1];c.rows.push({k:l?l.k:'slab',n:1});paneConc(P);P.querySelectorAll('.tl-crow')[c.rows.length-1].scrollIntoView({behavior:'smooth',block:'center'})};
    P.querySelector('[data-save]').onclick=async()=>{const R=concrete(c.rows,c.waste,c.truck);if(!R.net){G.toast('請先輸入尺寸');return}
      const old=c.id?(await G.list('r')).find(r=>r.id===c.id):null;
      const rec=await saveRec('calc',{kind:'concrete',name:c.name||'混凝土叫料',rows:c.rows,waste:num(c.waste),truck:num(c.truck),res:R},old?old.date:today(),old);
      c.id=rec.id;G.toast('已儲存到計算紀錄');paneConc(P)};
    P.querySelector('[data-x]').onclick=()=>exportConc({name:c.name,rows:c.rows,waste:c.waste,truck:c.truck},today());
    const nb=P.querySelector('[data-new]');if(nb)nb.onclick=()=>{st.cc=newCC();paneConc(P)};
    upd();
  }
  /* (c) 電線壓降 */
  function paneVd(P){
    const v=st.vd;
    const fs=[{k:'sys',l:'配電方式',type:'chips',opts:VDS.map(x=>x[1])},
      {k:'V',l:'電壓 (V)',type:'chips',opts:['110','220','380'],custom:1},
      {k:'L',l:'線路長度 (m，單程)',type:'num',step:5,half:1},{k:'I',l:'電流 (A)',type:'num',step:1,half:1},
      {k:'A',l:'線徑（銅線）',type:'chips',opts:WIRES.map(w=>w[0])}];
    const sysL=k=>(VDS.find(x=>x[0]===k)||VDS[0])[1],sysK=l=>(VDS.find(x=>x[1]===l)||VDS[0])[0];
    P.innerHTML='<div class="card tl-vd">'+fHTML(fs,{...v,sys:sysL(v.sys)})+'<p class="hint">單相三線、三相四線請填相電壓（對中性線），例如 110V 或 220V。</p><div class="tl-res" data-res="1"></div></div>'+
      '<div class="g2"><button type="button" class="btn pri" data-save="1">'+IC.check+(v.id?'儲存修改':'儲存')+'</button><button type="button" class="btn line" data-x="1">'+IC.excel+'匯出 Excel</button></div>'+
      '<p class="hint" style="margin-top:12px">公式：e = K × L × I ÷ (1000 × A)，K：單相二線 35.6、三相三線 30.8、單相三線／三相四線 17.8。只算壓降，線徑仍須核對安培容量。依屋內線路裝置規則，分路壓降宜 ≤ 3%、幹線＋分路合計 ≤ 5%。</p>';
    const f=bindForm(P.querySelector('.tl-vd'),fs);
    const read=()=>{const g=f.get();Object.assign(v,{sys:sysK(g.sys),V:g.V,L:g.L,I:g.I,A:g.A})};
    const area=a=>(WIRES.find(w=>w[0]===a)||[0,num(a)])[1];
    const upd=()=>{read();const R=vdrop(v.sys,v.V,v.L,v.I,area(v.A)),mw=minWire(v.sys,v.V,v.L,v.I,3);
      const lv=R.pct<=2?['良好','ok']:R.pct<=3?['可接受','blue']:R.pct<=5?['偏高','or']:['過大','red'];
      P.querySelector('[data-res]').innerHTML='<div class="tl-kv"><span>壓降</span><b class="big">'+fmt(R.e,2)+' V</b></div><div class="tl-kv"><span>壓降率</span><b>'+fmt(R.pct,2)+' % <span class="pill '+lv[1]+'">'+lv[0]+'</span></b></div>'+
        '<div class="tl-kv"><span>壓降 ≤3% 最小線徑</span><b>'+(mw?E(mw[0]):'超過 325mm²，請分路或並聯')+'</b></div>';v.res=R};
    P.querySelector('.tl-vd').addEventListener('input',upd);P.querySelector('.tl-vd').addEventListener('fchange',upd);
    P.querySelector('[data-save]').onclick=async()=>{upd();
      const name=await G.input('計算名稱',{value:v.name||('壓降 '+sysL(v.sys)+' '+v.L+'m '+v.I+'A'),clear:false});if(name==null)return;v.name=name;
      const old=v.id?(await G.list('r')).find(r=>r.id===v.id):null;
      const rec=await saveRec('calc',{kind:'vd',name,sys:v.sys,V:v.V,L:num(v.L),I:num(v.I),A:v.A,res:v.res},old?old.date:today(),old);v.id=rec.id;G.toast('已儲存到計算紀錄')};
    P.querySelector('[data-x]').onclick=()=>{upd();exportVd({...v,name:v.name||'電線壓降'},today())};
    upd();
  }
  /* (d) 坡度／面積／體積 */
  function paneGeo(P){
    const CS=[
      {t:'坡度（由高差算）',f:[['r','高差 (cm)',10],['l','水平距離 (m)',10]],run:d=>{const s=slope(d.r,d.l);return [['坡度',fmt(s.pct,2)+' %'],['比例','1 : '+fmt(s.ratio,1)],['角度',fmt(s.deg,2)+'°']]}},
      {t:'由坡度算高差（排水管）',f:[['p','坡度 (%)',1],['l','長度 (m)',20]],run:d=>[['高差',fmt(num(d.p)/100*num(d.l)*100,1)+' cm'],['比例','1 : '+(num(d.p)>0?fmt(100/num(d.p),1):'—')]]},
      {t:'矩形面積',f:[['a','長 (m)',5],['b','寬 (m)',4]],run:d=>{const a=num(d.a)*num(d.b);return [['面積',fmt(a,3)+' m²'],['坪',fmt(a*121/400,2)+' 坪']]}},
      {t:'三角形面積',f:[['a','底 (m)',4],['b','高 (m)',3]],run:d=>{const a=num(d.a)*num(d.b)/2;return [['面積',fmt(a,3)+' m²'],['坪',fmt(a*121/400,2)+' 坪']]}},
      {t:'圓面積',f:[['d','直徑 (m)',1]],run:d=>{const a=Math.PI*(num(d.d)/2)**2;return [['面積',fmt(a,4)+' m²'],['周長',fmt(Math.PI*num(d.d),3)+' m']]}},
      {t:'長方體體積（水池、坑）',f:[['a','長 (m)',2],['b','寬 (m)',2],['c','高 (m)',1]],run:d=>{const v=num(d.a)*num(d.b)*num(d.c);return [['體積',fmt(v,3)+' m³'],['容量',fmt(v*1000,0)+' 公升']]}},
      {t:'圓柱體積（水塔、管內）',f:[['d','直徑 (m)',1],['h','高／長 (m)',1]],run:d=>{const v=Math.PI*(num(d.d)/2)**2*num(d.h);return [['體積',fmt(v,4)+' m³'],['容量',fmt(v*1000,1)+' 公升']]}}
    ];
    P.innerHTML=CS.map((c,i)=>'<div class="card" data-ci="'+i+'"><h3>'+c.t+'</h3><div class="'+(c.f.length===3?'g3':c.f.length===2?'g2':'')+'">'+c.f.map(([k,l,d])=>'<div><label class="l">'+l+'</label><input type="number" inputmode="decimal" step="any" data-g="'+k+'" value="'+d+'"></div>').join('')+'</div><div class="tl-res"></div></div>').join('');
    P.querySelectorAll('[data-ci]').forEach(el=>{const c=CS[+el.dataset.ci];const upd=()=>{const d={};el.querySelectorAll('[data-g]').forEach(i=>d[i.dataset.g]=i.value);
      el.querySelector('.tl-res').innerHTML=c.run(d).map(([a,b])=>'<div class="tl-kv"><span>'+a+'</span><b>'+b+'</b></div>').join('')};el.addEventListener('input',upd);upd()});
  }
  /* 計算紀錄 */
  async function paneHist(P){
    const list=(await recs('calc')).slice().sort(byDate);
    P.innerHTML=scopeHTML()+(list.length?'<div class="list">'+list.map(r=>{const d=r.data;return '<button type="button" class="item" data-id="'+r.id+'"><div><div class="t">'+E(d.name||'')+'</div><div class="s">'+dShort(r.date)+'・'+(d.kind==='concrete'?'混凝土 '+fmt(d.res.total,2)+' m³・'+d.res.trucks+' 車':'壓降 '+fmt(d.res&&d.res.pct,2)+'%')+E(ptag(r))+'</div></div><span class="r">'+(d.kind==='concrete'?IC.truck:IC.calc)+'</span></button>'}).join('')+'</div>'
      :'<div class="empty">還沒有儲存的計算。混凝土叫料、電線壓降算完可以按「儲存」。</div>');
    bindScope(P,()=>paneHist(P));
    P.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>{const r=list.find(x=>x.id===b.dataset.id);
      const o=G.sheet('<h3>'+E(r.data.name||'')+'</h3><p class="hint">'+dShort(r.date)+'</p><div class="list" style="margin-top:12px"><button type="button" class="btn pri" data-a="open">'+IC.edit+'開啟</button><button type="button" class="btn line" data-a="x">'+IC.excel+'匯出 Excel</button><button type="button" class="btn red" data-a="del">'+IC.trash+'刪除</button></div>');
      o.querySelector('[data-a=open]').onclick=()=>{o.close();if(r.data.kind==='concrete'){st.cc={id:r.id,...JSON.parse(JSON.stringify(r.data))};st.tab='conc'}else{st.vd={...st.vd,...r.data,id:r.id};st.tab='vd'}draw()};
      o.querySelector('[data-a=x]').onclick=()=>{o.close();r.data.kind==='concrete'?exportConc(r.data,r.date):exportVd(r.data,r.date)};
      o.querySelector('[data-a=del]').onclick=async()=>{o.close();if(await delRec(r,'這筆計算'))paneHist(P)}});
  }
  draw();
}
function exportConc(c,date){
  const R=concrete(c.rows,c.waste,c.truck),B=v=>({v,b:true});
  return xls([{name:'混凝土叫料',title:c.name||'混凝土叫料',sub:scopeName()+'　'+dSlash(date),header:['項次','構件','位置','尺寸','數量','單件 m³','小計 m³'],
    rows:c.rows.map((r,i)=>{const v=R.vols[i]||0,n=rowN(r);return [i+1,(CK[r.k]||{}).l||'',r.nm||'',concDim(r),n,n?r4(v/n):0,r4(v)]}),
    foot:[[B('淨體積'),'','','','','',B(R.net)],[B('損耗 %'),'','','','','',num(c.waste)],[B('含損耗'),'','','','','',B(R.total)],[B('建議叫料'),'','','','','',R.order],[B('每車 m³'),'','','','','',num(c.truck)],[B('車次'),'','','','','',B(R.trucks)]],
    widths:[7,8,16,26,7,10,10]}],(c.name||'混凝土叫料')+'_'+date);
}
function exportVd(v,date){
  const R=v.res||{};const sysL=(VDS.find(x=>x[0]===v.sys)||VDS[0])[1];
  return xls([{name:'電線壓降',title:v.name||'電線壓降',sub:scopeName()+'　'+dSlash(date),header:['項目','數值'],
    rows:[['配電方式',sysL],['電壓 (V)',num(v.V)],['線路長度 (m)',num(v.L)],['電流 (A)',num(v.I)],['線徑',v.A],['壓降 (V)',R.e],['壓降率 (%)',R.pct],['公式','e = K×L×I/(1000×A)，K='+VDK[v.sys]]],widths:[16,30]}],(v.name||'電線壓降')+'_'+date);
}

/* ================= 5. 安全計算 ================= */
const CHECKS=['開口已設護欄（上欄杆 90cm 以上，含中欄杆、腳趾板）或堅固蓋板','開口蓋板已固定並標示「開口」警告','無法設護欄處已設安全網或安全母索','施工架構件完整，工作台寬 40cm 以上、有上下設備','作業人員確實使用背負式安全帶並鉤掛於可靠點','合梯／移動梯狀況良好，未站於頂板作業','高空工作車已檢點，操作人員已受訓','作業區下方已設警示區、圍籬，禁止人員進入','工具、材料有防墜落措施，未堆放於邊緣','照明充足、通道無障礙物','天候良好（無強風、大雨），可以作業','作業前已實施危害告知及工具箱會議'];
async function openSafe(){
  const F=G.full('安全計算');
  const st={tab:'heat',T:33,RH:70,W:1,unit:'t',n:'2',mode:'h',ang:60,wll:'',ck:{loc:'',by:G.S.F.by||'',ans:{},note:''}};
  const draw=()=>{
    F.body.innerHTML=segHTML([['heat','熱危害'],['high','高處作業'],['lift','吊掛'],['hist','紀錄']],st.tab,'data-tab')+'<div class="tl-pane" style="margin-top:12px"></div>';
    F.body.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{st.tab=b.dataset.tab;draw()});
    const P=F.body.querySelector('.tl-pane');({heat:paneHeat,high:paneHigh,lift:paneLift,hist:paneHist})[st.tab](P);
  };
  function paneHeat(P){
    P.innerHTML='<div class="card"><div class="g2"><div><label class="l">氣溫 (°C)</label><input type="number" inputmode="decimal" step="any" data-h="T" value="'+E(st.T)+'"></div><div><label class="l">相對濕度 (%)</label><input type="number" inputmode="decimal" step="any" data-h="RH" value="'+E(st.RH)+'"></div></div><div class="tl-res" data-res="1"></div></div>'+
      '<button type="button" class="btn pri full" data-save="1">'+IC.check+'存成紀錄</button>'+
      '<div class="card" style="margin-top:14px"><h3>等級對照（熱指數）</h3><table class="t"><tr><th>熱指數</th><th>等級</th></tr>'+HEAT.map((h,i)=>'<tr><td>'+(i?HEAT[i-1].max:'')+(i?' ～ ':'未滿 ')+(h.max<1e8?h.max:'以上')+' °C</td><td><span class="pill '+h.cls+'">'+h.lv+'</span></td></tr>').join('')+'</table>'+
      '<p class="hint">熱指數依美國 NOAA 公式，由氣溫與濕度估算「體感溫度」，陽光直射下體感可再高約 8°C。法定高溫作業以綜合溫度熱指數（WBGT）判定，請依「高溫作業勞工作息時間標準」及勞動部熱危害預防指引辦理，本表僅供現場快速參考。</p></div>';
    const upd=()=>{const hi=heatIndex(st.T,st.RH),L=heatLevel(hi);st.hi=hi;st.lv=L.lv;
      P.querySelector('[data-res]').innerHTML='<div class="tl-kv"><span>熱指數</span><b class="big">'+fmt(hi,1)+' °C</b></div><div class="tl-kv"><span>等級</span><b><span class="pill '+L.cls+'" style="font-size:16px">'+L.lv+'</span></b></div><ul class="tl-ul">'+L.tips.map(t=>'<li>'+E(t)+'</li>').join('')+'</ul>'};
    P.querySelectorAll('[data-h]').forEach(i=>i.oninput=()=>{st[i.dataset.h]=i.value;upd()});
    P.querySelector('[data-save]').onclick=async()=>{upd();const loc=await G.input('地點（可空白）',{value:G.S.F.area||'',clear:false});if(loc==null)return;
      await saveRec('safe',{kind:'heat',T:num(st.T),RH:num(st.RH),hi:st.hi,lv:st.lv,loc,time:G.fTime(Date.now())},today());G.toast('已存成紀錄')};
    upd();
  }
  function paneHigh(P){
    const c=st.ck;
    P.innerHTML='<div class="card"><div class="g2"><div><label class="l">地點</label><input type="text" data-c="loc" value="'+E(c.loc)+'" placeholder="例：3F 管道間"></div><div><label class="l">檢查人</label><input type="text" data-c="by" value="'+E(c.by)+'"></div></div>'+
      '<button type="button" class="btn line sm full" data-allok="1" style="margin-top:12px">'+IC.check+'全部設為合格</button>'+
      CHECKS.map((q,i)=>'<div class="tl-ck"><span>'+(i+1)+'. '+E(q)+'</span><div class="seg" data-q="'+i+'">'+['合格','不合格','不適用'].map(a=>'<button type="button" data-v="'+a+'" class="'+(c.ans[i]===a?'on':'')+'">'+a+'</button>').join('')+'</div></div>').join('')+
      '<label class="l">改善說明／備註</label><textarea data-c="note" placeholder="不合格項目的改善方式、期限">'+E(c.note)+'</textarea><div class="tl-res" data-res="1"></div></div>'+
      '<button type="button" class="btn pri full" data-save="1">'+IC.check+'儲存檢查紀錄</button>';
    const upd=()=>{const a=Object.values(c.ans),ok=a.filter(x=>x==='合格').length,ng=a.filter(x=>x==='不合格').length,un=CHECKS.length-a.length;
      P.querySelector('[data-res]').innerHTML='合格 <b>'+ok+'</b>　不合格 <b style="color:var(--red)">'+ng+'</b>　未勾 <b>'+un+'</b>'+(ng?'<p class="hint" style="color:var(--red)">有不合格項目：改善完成前不得進行高處作業。</p>':'')};
    P.querySelectorAll('[data-c]').forEach(i=>i.oninput=()=>{c[i.dataset.c]=i.value});
    P.querySelectorAll('[data-q] button').forEach(b=>b.onclick=()=>{const q=b.parentNode.dataset.q;c.ans[q]=b.dataset.v;b.parentNode.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));upd()});
    P.querySelector('[data-allok]').onclick=()=>{CHECKS.forEach((q,i)=>c.ans[i]='合格');paneHigh(P)};
    P.querySelector('[data-save]').onclick=async()=>{const un=CHECKS.length-Object.keys(c.ans).length;
      if(un&&!await G.ask('還有 '+un+' 項沒勾，要先存嗎？','先存'))return;
      const items=CHECKS.map((q,i)=>[q,c.ans[i]||'']);const ng=items.filter(x=>x[1]==='不合格').length;
      await saveRec('safe',{kind:'check',title:'開口／高處作業檢查',loc:c.loc,by:c.by,items,note:c.note,ng,pass:!ng},today());
      G.toast(ng?'已儲存（有 '+ng+' 項不合格）':'已儲存，全部合格');st.ck={loc:c.loc,by:c.by,ans:{},note:''};paneHigh(P)};
    upd();
  }
  function paneLift(P){
    P.innerHTML='<div class="card"><div class="g2"><div><label class="l">吊物重量</label><input type="number" inputmode="decimal" step="any" data-s="W" value="'+E(st.W)+'"></div><div><label class="l">單位</label>'+segHTML([['t','公噸'],['kg','公斤']],st.unit,'data-unit')+'</div></div>'+
      '<label class="l">受力吊索條數</label><div class="chips">'+['1','2','3','4'].map(n=>'<button type="button" class="chip '+(n===st.n?'on':'')+'" data-n="'+n+'">'+n+' 條</button>').join('')+'</div>'+
      '<label class="l">角度量法</label>'+segHTML([['h','吊索與水平面夾角 α'],['v','兩吊索間夾角 θ']],st.mode,'data-mode')+
      '<label class="l">角度 (度)</label><div class="chips" style="margin-bottom:8px">'+(st.mode==='h'?[30,45,60,90]:[0,60,90,120]).map(a=>'<button type="button" class="chip" data-ang="'+a+'">'+a+'°</button>').join('')+'</div><input type="number" inputmode="decimal" step="any" data-s="ang" value="'+E(st.ang)+'">'+
      '<label class="l">每條吊索額定荷重（公噸，可空白）</label><input type="number" inputmode="decimal" step="any" data-s="wll" value="'+E(st.wll)+'" placeholder="例：2">'+
      '<div class="tl-res" data-res="1"></div></div><button type="button" class="btn pri full" data-save="1">'+IC.check+'存成紀錄</button>'+
      '<p class="hint" style="margin-top:12px">公式：每條張力 T = W ÷ (n × sin α)，α 為吊索與水平面的夾角；若用兩吊索間夾角 θ，則 T = W ÷ (n × cos(θ/2))。四點吊掛時吊索長度難以完全相等，一般保守以 2～3 條受力計算。此為粗估，正式吊掛請依吊掛計畫及起重機額定荷重表確認。</p>';
    const upd=()=>{const W=st.unit==='kg'?num(st.W)/1000:num(st.W),R=slingTension(W,st.n,st.ang,st.mode);
      const a=st.mode==='h'?num(st.ang):90-num(st.ang)/2;   // 換成與水平夾角
      const warn=!R.ok||a<30?['嚴禁：角度太小，吊索張力過大','red']:a<45?['注意：張力明顯放大，建議加長吊索','or']:a<60?['可以，建議再加大角度','blue']:['良好','ok'];
      const over=num(st.wll)>0&&R.ok&&R.T>num(st.wll);
      P.querySelector('[data-res]').innerHTML=R.ok?'<div class="tl-kv"><span>每條吊索張力</span><b class="big">'+fmt(R.T,3)+' t</b></div><div class="tl-kv"><span>約</span><b>'+fmt(R.T*1000,0)+' kg</b></div><div class="tl-kv"><span>角度係數</span><b>× '+fmt(R.k,3)+'</b></div><div class="tl-kv"><span>與水平夾角</span><b>'+fmt(a,1)+'° <span class="pill '+warn[1]+'">'+warn[0]+'</span></b></div>'+
        (num(st.wll)>0?'<div class="tl-kv"><span>額定荷重 '+fmt(num(st.wll))+' t</span><b><span class="pill '+(over?'red':'ok')+'">'+(over?'超過，不可吊':'足夠')+'</span></b></div>':''):'<span class="pill red">角度不合理，無法計算</span>';
      st.res={T:R.T,k:R.k,a,warn:warn[0],over}};
    P.querySelectorAll('[data-s]').forEach(i=>i.oninput=()=>{st[i.dataset.s]=i.value;upd()});
    P.querySelectorAll('[data-unit]').forEach(b=>b.onclick=()=>{st.unit=b.dataset.unit;paneLift(P)});
    P.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{if(st.mode!==b.dataset.mode){st.mode=b.dataset.mode;st.ang=st.mode==='h'?60:60}paneLift(P)});
    P.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>{st.n=b.dataset.n;paneLift(P)});
    P.querySelectorAll('[data-ang]').forEach(b=>b.onclick=()=>{st.ang=b.dataset.ang;P.querySelector('[data-s=ang]').value=st.ang;upd()});
    P.querySelector('[data-save]').onclick=async()=>{upd();if(!st.res.T||!isFinite(st.res.T)){G.toast('請先輸入正確數值');return}
      const item=await G.input('吊物名稱（可空白）',{placeholder:'例：冰水主機',clear:false});if(item==null)return;
      await saveRec('safe',{kind:'sling',item,W:num(st.W),unit:st.unit,n:+st.n,mode:st.mode,ang:num(st.ang),wll:num(st.wll),res:st.res},today());G.toast('已存成紀錄')};
    upd();
  }
  async function paneHist(P){
    const list=(await recs('safe')).slice().sort(byDate);
    P.innerHTML=scopeHTML()+(list.length?'<button type="button" class="btn line full" data-x="1" style="margin-bottom:12px">'+IC.excel+'匯出 Excel</button><div class="list">'+list.map(r=>{const s=safeSum(r);return '<button type="button" class="item" data-id="'+r.id+'"><div><div class="t">'+E(s[0])+'</div><div class="s">'+dShort(r.date)+'・'+E(s[1])+E(ptag(r))+'</div></div><span class="r">'+E(s[2]||'')+'</span></button>'}).join('')+'</div>'
      :'<div class="empty">還沒有安全紀錄</div>');
    bindScope(P,()=>paneHist(P));
    P.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>{const r=list.find(x=>x.id===b.dataset.id),d=r.data,s=safeSum(r);
      const det=d.kind==='check'?'<table class="t">'+d.items.map(([q,a])=>'<tr><td>'+E(q)+'</td><td style="white-space:nowrap'+(a==='不合格'?';color:var(--red);font-weight:700':'')+'">'+E(a||'—')+'</td></tr>').join('')+'</table>'+(d.note?'<p>'+E(d.note)+'</p>':''):'<p>'+E(s[1])+'</p>';
      const o=G.sheet('<h3>'+E(s[0])+'</h3><p class="hint">'+dShort(r.date)+'</p>'+det+'<div class="g2" style="margin-top:14px"><button type="button" class="btn red" data-a="del">'+IC.trash+'刪除</button><button type="button" class="btn line" data-a="x">關閉</button></div>');
      o.querySelector('[data-a=x]').onclick=()=>o.close();
      o.querySelector('[data-a=del]').onclick=async()=>{o.close();if(await delRec(r))paneHist(P)}});
    const xb=P.querySelector('[data-x]');if(xb)xb.onclick=()=>xls([{name:'安全紀錄',title:scopeName()+' 安全計算／檢查紀錄',header:['日期','類別','地點／項目','結果','內容',...(ST.all?['工程']:[])],
      rows:list.slice().sort(byDateAsc).map(r=>{const s=safeSum(r),d=r.data;return [r.date,s[0],d.loc||d.item||'',s[2]||'',d.kind==='check'?d.items.map(([q,a],i)=>(i+1)+'.'+(a||'未勾')).join(' ')+(d.note?'；'+d.note:''):s[1],...(ST.all?[pname(r.pid)]:[])]}),widths:[12,14,16,12,60,18]}],scopeName()+'_安全紀錄_'+today());
  }
  draw();
}
function safeSum(r){const d=r.data;
  if(d.kind==='heat')return ['熱危害評估',(d.loc?d.loc+'・':'')+(d.time?d.time+' ':'')+'氣溫 '+d.T+'°C、濕度 '+d.RH+'% → 熱指數 '+fmt(d.hi,1)+'°C',d.lv];
  if(d.kind==='sling')return ['吊掛張力粗估',(d.item?d.item+'・':'')+d.W+(d.unit==='kg'?' kg':' t')+'、'+d.n+' 條、'+(d.mode==='v'?'吊索間夾角 ':'水平夾角 ')+d.ang+'° → 每條 '+fmt(d.res.T,3)+' t',d.res.over?'超過額定':d.res.warn.split('：')[0]];
  return [d.title||'開口／高處作業檢查',(d.loc?d.loc+'・':'')+(d.by?'檢查人 '+d.by:''),d.ng?d.ng+' 項不合格':'合格'];
}

/* ================= 6. 安全計畫書 ================= */
const SECS=[['law','法規依據'],['org','組織與職責'],['haz','危害辨識'],['mea','防護措施'],['edu','教育訓練'],['emg','緊急應變'],['chk','檢查與紀錄']];
const CNO='一二三四五六七八九十';
const L=(...a)=>a.map((s,i)=>(i+1)+'. '+s).join('\n');
const P_ORG=['工地負責人（工地主任）：綜理本工程安全衛生管理，督導本計畫之執行。','職業安全衛生管理人員：規劃、推動安全衛生管理事項，執行巡檢並指導改善。','作業主管／領班：於作業現場指揮、監督作業人員依安全作業程序施工。','作業人員：遵守安全衛生工作守則，正確使用防護具，發現危害立即通報。','協力廠商：依承攬契約及本計畫辦理，指派現場負責人參加協議組織會議。'];
const P_EDU=['新進及在職勞工依「職業安全衛生教育訓練規則」實施一般安全衛生教育訓練（新僱勞工 3 小時以上）。','每日作業前實施工具箱會議（TBM），說明當日作業危害及防護措施。','特殊作業人員（起重機操作、吊掛、高空工作車、作業主管等）應具備合格證照。','教育訓練留存簽到表、教材及照片紀錄。'];
const P_EMG=['工地張貼緊急聯絡網（119、110、鄰近醫院、主管人員電話）於明顯處。','發生事故時立即停止作業、搶救傷患並保持現場，通報工地負責人。','發生死亡災害、罹災人數 3 人以上或 1 人以上須住院治療之職業災害，應於 8 小時內通報勞動檢查機構。','工地備置急救箱、滅火器，並定期辦理緊急應變演練。'];
const P_CHK=['職安衛人員每日巡檢，填寫自動檢查紀錄，缺失限期改善並複查。','機具設備依「職業安全衛生管理辦法」實施定期檢查、重點檢查及作業檢點。','每月召開協議組織會議，檢討安全衛生執行情形。','各項紀錄保存三年以上。'];
const SCOPE='本工程機電設備（給排水、電氣、消防、空調、弱電）安裝工程，於施工期間依本計畫辦理安全衛生管理。';
const PLANS={
  osh:{t:'職業安全衛生計畫',sec:{
    law:L('職業安全衛生法及其施行細則','職業安全衛生管理辦法','職業安全衛生設施規則','營造安全衛生設施標準','職業安全衛生教育訓練規則','勞工健康保護規則'),
    haz:L('墜落、滾落：施工架、樓板開口、樓梯間、屋頂及管道間作業。','感電：臨時用電、配電盤接線、電動工具漏電。','物體飛落、倒塌：材料堆置、吊運作業。','被夾、被捲、被切割：電動工具、切管機、砂輪機。','火災：焊接、切割等動火作業。','健康危害：高溫、粉塵、噪音、有機溶劑。'),
    mea:L('開口及樓板邊緣設置護欄、護蓋或安全網。','臨時用電設漏電斷路器，電線架高或加保護，配電箱上鎖並標示。','電動工具使用前檢點，接地良好、防護罩完整。','動火作業事先申請許可，備滅火器並派員監火。','作業人員配戴安全帽、安全鞋、反光背心，依作業需要使用安全帶、護目鏡、手套。','材料分類堆置整齊，通道保持暢通。')}},
  fall:{t:'墜落災害防止計畫',sec:{
    law:L('職業安全衛生法','職業安全衛生設施規則','營造安全衛生設施標準（墜落災害防止、施工架相關規定）','高架作業勞工保護措施標準'),
    haz:L('高度 2 公尺以上作業：施工架、高空工作車、合梯、屋頂、天花板內配管配線。','樓板開口、電梯井、管道間開口未防護。','未使用或未正確鉤掛安全帶。','強風、雨天致滑倒或失足。'),
    mea:L('高度 2 公尺以上之開口、樓板邊緣設置護欄（上欄杆高度 90 公分以上，含中欄杆、腳趾板）或堅固蓋板並標示。','無法設置護欄時，設置安全網並使用背負式安全帶，鉤掛於可靠錨錠點或安全母索。','施工架由合格人員組立，設置工作台（寬度 40 公分以上）、上下設備及護欄，使用前檢點。','合梯應具堅固構造、安全梯面及繫材，禁止站立於頂板作業。','高空工作車操作人員應受訓合格，工作台上人員佩掛安全帶。','強風、大雨等惡劣天候停止高處作業。')}},
  chem:{t:'危害性化學品管理計畫',sec:{
    law:L('職業安全衛生法','危害性化學品標示及通識規則','有機溶劑中毒預防規則','特定化學物質危害預防標準','危害性化學品評估及分級管理辦法'),
    haz:L('機電工程常用化學品：PVC 膠合劑、油漆及稀釋劑（有機溶劑）、防火填塞材料、冷媒、清潔劑。','焊接燻煙、乙炔／氧氣等高壓氣體鋼瓶。','可能造成火災爆炸、吸入中毒、皮膚或眼睛灼傷。'),
    mea:L('建立危害性化學品清單，現場備有最新安全資料表（SDS），容器張貼 GHS 危害標示。','化學品容器保持密閉，存放於通風良好、遠離火源處並分類儲存。','室內或通風不良處使用有機溶劑時，設置局部排氣或整體換氣裝置。','作業人員依 SDS 使用防毒口罩、防護手套、護目鏡等防護具。','高壓氣體鋼瓶直立固定並裝護蓋，乙炔鋼瓶裝設逆火防止器。','廢棄化學品及容器依規定分類回收處理，不得任意傾倒。'),
    edu:L('使用化學品之勞工實施危害通識教育訓練，說明標示、SDS 及防護方法。','有機溶劑作業應指定有機溶劑作業主管。','每日作業前實施工具箱會議，說明當日使用化學品之危害。','教育訓練留存簽到表、教材及照片紀錄。')}},
  lift:{t:'吊掛作業安全計畫',sec:{
    law:L('職業安全衛生法','職業安全衛生設施規則','起重升降機具安全規則','營造安全衛生設施標準','危險性機械及設備安全檢查規則'),
    org:L(...P_ORG,'吊掛作業指揮人員：統一指揮信號，確認吊掛區淨空後始可吊運。'),
    haz:L('吊物墜落、吊具（鋼索、吊帶）斷裂。','起重機翻覆、地盤沉陷。','吊臂碰觸架空電線造成感電。','作業人員被吊物撞擊或夾傷。'),
    mea:L('移動式起重機應具合格檢查證，操作人員及吊掛人員均須受訓合格。','作業前確認地盤承載力，外伸撐座完全伸出並舖設墊板。','吊掛用具使用前檢點，有斷股、變形、損傷者不得使用；吊鉤應有防脫舌片。','不得超過額定荷重；吊索間夾角以 60 度以內為宜，不宜超過 90 度。','吊掛作業區設警示圍籬，禁止人員進入吊物下方。','吊運時設專人指揮並使用導引繩，強風時停止吊掛作業。')}},
  heat:{t:'熱危害預防計畫',sec:{
    law:L('職業安全衛生法','職業安全衛生設施規則（戶外作業熱危害預防）','高溫作業勞工作息時間標準','勞工健康保護規則'),
    haz:L('夏季戶外、屋頂、機房及通風不良空間作業。','高溫高濕可能引起熱痙攣、熱衰竭、中暑。','高齡、慢性病、新進或復工勞工風險較高。'),
    mea:L('每日依中央氣象署溫度與熱指數（或 WBGT）評估熱危害風險等級。','提供充足飲用水（每 20～30 分鐘 150～250 毫升）及電解質。','設置遮陽、通風之休息區，調整作業時間避開中午高溫時段。','依風險等級調整作業與休息時間，增加休息頻率。','新進及復工人員安排 5～7 天熱適應期。','穿著透氣、淺色衣物，主管注意觀察勞工身體狀況。'),
    emg:L(...P_EMG,'發現疑似中暑者立即移至陰涼處、鬆開衣物、以水降溫並補充水分，意識不清時立即送醫（119）。')}}
};
const planDef=k=>{const s=PLANS[k].sec;return {law:s.law,org:s.org||L(...P_ORG),haz:s.haz,mea:s.mea,edu:s.edu||L(...P_EDU),emg:s.emg||L(...P_EMG),chk:s.chk||L(...P_CHK)}};
const SIGN=[['a','製表人'],['b','職安衛人員'],['c','工地主任'],['d','專案經理']];
async function openPlans(){
  const F=G.full('安全計畫書');
  const draw=async()=>{
    const list=(await recs('plan')).slice().sort(byDate);
    F.body.innerHTML='<h3>新增計畫書</h3><div class="g2 tl-grid" style="margin-bottom:18px">'+Object.entries(PLANS).map(([k,p])=>'<button type="button" class="tile" data-new="'+k+'">'+IC.shield+p.t+'</button>').join('')+'</div>'+
      '<h3>已存的計畫書</h3>'+scopeHTML()+(list.length?'<div class="list">'+list.map(r=>'<button type="button" class="item" data-id="'+r.id+'"><div><div class="t">'+E(r.data.title)+'</div><div class="s">'+dSlash(r.date)+'・'+E(r.data.f.proj||'')+'</div></div><span class="r">'+IC.word+'</span></button>').join('')+'</div>':'<div class="empty">還沒有計畫書，點上面的範本開始</div>');
    bindScope(F.body,draw);
    F.body.querySelectorAll('[data-new]').forEach(b=>b.onclick=()=>editPlan(null,b.dataset.new,draw));
    F.body.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>editPlan(list.find(r=>r.id===b.dataset.id),null,draw));
  };
  draw();
}
function editPlan(rec,tpl,after){
  const P=G.cur()||{};tpl=tpl||rec.data.tpl;
  const p=rec?JSON.parse(JSON.stringify(rec.data)):{tpl,title:PLANS[tpl].t,
    f:{proj:P.name||'',addr:P.address||'',comp:(G.comp(P.cid)||{}).name||'',date:today(),boss:'',osh:'',scope:SCOPE},sec:planDef(tpl),sign:{a:G.S.F.by||'',b:'',c:'',d:''}};
  let cur=rec;
  const F=G.full(p.title,{onClose:after});
  const inp=(k,l,v,t='text')=>'<label class="l">'+l+'</label><input type="'+t+'" data-pf="'+k+'" value="'+E(v)+'">';
  F.body.innerHTML='<div class="card"><h3>基本資料</h3>'+inp('title','計畫書名稱',p.title)+inp('proj','工程名稱',p.f.proj)+inp('addr','工程地址',p.f.addr)+inp('comp','承攬廠商',p.f.comp)+
    '<div class="g2"><div>'+inp('date','訂定日期',p.f.date,'date')+'</div><div>'+inp('osh','職安衛人員',p.f.osh)+'</div></div>'+inp('boss','工地負責人',p.f.boss)+'</div>'+
    '<div class="card tl-sec"><h3>'+CNO[0]+'、工程概要</h3><textarea data-pf="scope">'+E(p.f.scope)+'</textarea></div>'+
    SECS.map(([k,l],i)=>'<div class="card tl-sec"><div class="row sb"><h3>'+CNO[i+1]+'、'+l+'</h3><button type="button" class="btn line sm" data-reset="'+k+'">恢復預設</button></div><textarea data-ps="'+k+'">'+E(p.sec[k])+'</textarea></div>').join('')+
    '<div class="card"><h3>簽核人員</h3><div class="g2">'+SIGN.map(([k,l])=>'<div><label class="l">'+l+'</label><input type="text" data-sg="'+k+'" value="'+E(p.sign[k]||'')+'"></div>').join('')+'</div><p class="hint">Word 會產生簽核表，簽名欄留白供手寫。</p></div>'+
    '<div class="g2 tl-sticky"><button type="button" class="btn pri" data-save="1">'+IC.check+'儲存</button><button type="button" class="btn blue" data-word="1">'+IC.word+'匯出 Word</button></div>'+
    (rec?'<button type="button" class="btn red full" data-del="1" style="margin-top:10px">'+IC.trash+'刪除這份計畫書</button>':'');
  const B=F.body;
  const collect=()=>{B.querySelectorAll('[data-pf]').forEach(i=>{if(i.dataset.pf==='title')p.title=i.value.trim()||PLANS[tpl].t;else p.f[i.dataset.pf]=i.value});
    B.querySelectorAll('[data-ps]').forEach(i=>p.sec[i.dataset.ps]=i.value);B.querySelectorAll('[data-sg]').forEach(i=>p.sign[i.dataset.sg]=i.value.trim());return p};
  B.querySelectorAll('[data-reset]').forEach(b=>b.onclick=async()=>{if(!await G.ask('把這一段恢復成預設內容？','恢復'))return;B.querySelector('[data-ps="'+b.dataset.reset+'"]').value=planDef(tpl)[b.dataset.reset]});
  const save=async()=>{collect();cur=await saveRec('plan',JSON.parse(JSON.stringify(p)),p.f.date||today(),cur);return cur};
  B.querySelector('[data-save]').onclick=async()=>{await save();G.toast('已儲存')};
  B.querySelector('[data-word]').onclick=async()=>{await save();G.busy('產生 Word…');try{const b=await planDocx(p);G.busy(false);await G.out(b,G.safeName(p.title+'_'+(p.f.proj||'')+'_'+(p.f.date||today()))+'.docx')}catch(e){console.error(e);G.toast('匯出失敗：'+e.message)}finally{G.busy(false)}};
  const d=B.querySelector('[data-del]');if(d)d.onclick=async()=>{if(await delRec(cur,'這份計畫書'))F.close()};
}
async function planDocx(p){
  const d=G.docx.doc({title:p.title,margin:2,size:12,footer:p.title}),W=d.width,f=p.f,H=t=>({t,b:true,shade:'EEEEEE',align:'center'});
  d.p(p.title,{align:'center',b:true,sz:18,after:10});
  d.table([[H('工程名稱'),{t:f.proj,span:3}],[H('工程地址'),{t:f.addr,span:3}],[H('承攬廠商'),f.comp,H('訂定日期'),dSlash(f.date)],[H('工地負責人'),f.boss,H('職安衛人員'),f.osh]],{widths:[3,W/2-3,3,W/2-3]});
  d.space(8);
  const secs=[[CNO[0]+'、工程概要',f.scope],...SECS.map(([k,l],i)=>[CNO[i+1]+'、'+l,p.sec[k]])];
  for(const [h,txt] of secs){
    d.p(h,{b:true,sz:14,before:8,after:4,keep:true});
    String(txt||'').split('\n').map(s=>s.trim()).filter(Boolean).forEach(s=>d.p(s,{indent:.6,after:2,line:1.2,align:'both'}));
  }
  d.p(CNO[SECS.length+1]+'、簽核',{b:true,sz:14,before:10,after:4,keep:true});
  const cw=(W-2.4)/SIGN.length;
  d.table([{cells:[H('職稱'),...SIGN.map(s=>H(s[1]))],header:true},{cells:[H('姓名'),...SIGN.map(s=>({t:p.sign[s[0]]||'',align:'center'}))],h:1},{cells:[H('簽名'),...SIGN.map(()=>'')],h:2},{cells:[H('日期'),...SIGN.map(()=>'')],h:1}],{widths:[2.4,...SIGN.map(()=>cw)]});
  return d.blob();
}

/* ================= 工具頁 ================= */
G.css(`
.tl-step{display:grid;grid-template-columns:44px minmax(0,1fr) 44px;gap:4px}
.tl-step input{text-align:center;font-size:20px;font-weight:700;padding:8px 2px}
.tl-step .btn{min-height:48px;font-size:24px;padding:0}
.tl-gh{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin:16px 2px 6px;font-size:15px;color:var(--sub)}
.tl-gh b{color:var(--ink);font-size:17px}
.tl-res{background:color-mix(in srgb,var(--acc) 16%,var(--card));border-radius:14px;padding:10px 14px;margin-top:14px}
.tl-res:empty{display:none}
.tl-kv{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:7px 0;border-bottom:1px dashed var(--line)}
.tl-kv:last-child{border-bottom:none}
.tl-kv b{font-size:18px;text-align:right}
.tl-kv b.big,.tl-res .big{font-size:26px;font-weight:900}
.tl-me{color:var(--sub)}
.tl-sc{margin-bottom:12px}
.tl-sc .chip{max-width:100%;overflow:hidden;text-overflow:ellipsis}
.tl-tabs{margin-bottom:4px}
.tl-bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:14px 0 4px}
.tl-bar input[type=month]{flex:1;min-width:150px}
.tl-prev{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.tl-prev .pill{font-size:15px;padding:3px 10px}
.tl-ck{padding:12px 0;border-bottom:1px solid var(--line)}
.tl-ck span{display:block;font-size:16px;margin-bottom:6px}
.tl-ck .seg button{font-size:15px;min-height:42px;padding:6px 2px}
.tl-ck .seg button.on[data-v="合格"]{background:var(--ok);color:#fff}
.tl-ck .seg button.on[data-v="不合格"]{background:var(--red);color:#fff}
.tl-crow{position:relative}
.tl-x{position:absolute;right:8px;top:8px;border:none;background:none;color:var(--sub);width:40px;height:40px;cursor:pointer;display:grid;place-items:center}
.tl-x svg{width:22px;height:22px}
.tl-grid .tile{min-height:116px}
.tl-q{font-weight:900;font-size:18px;white-space:nowrap}
.tl-mic.on{animation:tlp 1s infinite}
@keyframes tlp{50%{opacity:.6}}
@media (prefers-reduced-motion:reduce){.tl-mic.on{animation:none;outline:3px solid var(--acc)}}
.tl-ul{margin:8px 0 2px;padding-left:20px}
.tl-ul li{margin:4px 0}
table.t td.n,table.t th.n{text-align:right;white-space:nowrap}
.tl-sec textarea{min-height:170px;font-size:16px;line-height:1.6}
.tl-sec h3{margin:0}
.tl-sec .row{margin-bottom:8px}
.tl-sticky{position:sticky;bottom:calc(8px + env(safe-area-inset-bottom));z-index:2}
.tl-sticky .btn{box-shadow:0 4px 14px rgba(0,0,0,.18)}
.pill.or{background:#fff1dc;color:#8a5200;border-color:#f3d19c}
`);
const TOOLS=[
  ['users','點工紀錄','出工、工時、加班',openLabor],
  ['drill','電動工具清冊','數量、狀態、保管',openTool],
  ['box','材料進出','進料、領料、庫存',openMat],
  ['calc','工程計算','換算、混凝土、壓降',()=>openCalc()],
  ['shield','安全計算','熱危害、高處、吊掛',openSafe],
  ['word','安全計畫書','五種範本、匯出 Word',openPlans]
];
T.open={labor:openLabor,tool:openTool,mat:openMat,calc:openCalc,safe:openSafe,plan:openPlans};
G.page('tools',async el=>{
  const p=G.cur()||{};
  el.innerHTML='<h2>工具</h2><p class="hint" style="margin:-6px 0 12px">目前工程：'+E(p.name||'')+'</p><div class="g2 tl-grid">'+
    TOOLS.map(([ic,t,s],i)=>'<button type="button" class="tile" data-i="'+i+'">'+(IC[ic]||'')+'<span>'+t+'</span><small>'+s+'</small></button>').join('')+'</div>';
  el.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>Promise.resolve(TOOLS[+b.dataset.i][3]()).catch(e=>{console.error(e);G.toast('出錯了：'+e.message)}));
});
})();
