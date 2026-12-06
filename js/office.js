/* 工地相機 V2：檔案產生器（不用外部套件）
   G.zip.make(files) / G.zip.read(blob)
   G.docx.doc(opt) → Word 文件產生器
   G.xlsx.make(sheets) → Excel
   G.pdf.make(pages) → PDF（每頁一張 JPEG）                                    */
'use strict';
(()=>{
const G=window.G;
const enc=new TextEncoder();
const xe=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'');

/* ================= ZIP ================= */
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
const crc32=u=>{let c=0xffffffff;for(let i=0;i<u.length;i++)c=CRC[(c^u[i])&255]^(c>>>8);return (c^0xffffffff)>>>0};
const canDeflate=typeof CompressionStream!=='undefined';
async function deflate(u){const s=new Blob([u]).stream().pipeThrough(new CompressionStream('deflate-raw'));return new Uint8Array(await new Response(s).arrayBuffer())}
async function inflate(u){const s=new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw'));return new Uint8Array(await new Response(s).arrayBuffer())}
G.zip={
  /* files: [{name, data: Uint8Array|string}] */
  async make(files,mime='application/zip'){
    const parts=[],cent=[];let off=0;const d=new Date();
    const dt=((d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1))&0xffff,dd=(((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate())&0xffff;
    for(const f of files){
      const name=enc.encode(f.name),raw=typeof f.data==='string'?enc.encode(f.data):f.data,crc=crc32(raw);
      let data=raw,method=0;
      if(canDeflate&&raw.length>200&&!/\.(jpe?g|png|mp4|webm|mov|zip|docx|xlsx|pdf)$/i.test(f.name)){try{const z=await deflate(raw);if(z.length<raw.length){data=z;method=8}}catch(e){}}
      const h=new DataView(new ArrayBuffer(30));
      h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(8,method,true);h.setUint16(10,dt,true);h.setUint16(12,dd,true);
      h.setUint32(14,crc,true);h.setUint32(18,data.length,true);h.setUint32(22,raw.length,true);h.setUint16(26,name.length,true);h.setUint16(28,0,true);
      parts.push(new Uint8Array(h.buffer),name,data);
      const c=new DataView(new ArrayBuffer(46));
      c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(10,method,true);c.setUint16(12,dt,true);c.setUint16(14,dd,true);
      c.setUint32(16,crc,true);c.setUint32(20,data.length,true);c.setUint32(24,raw.length,true);c.setUint16(28,name.length,true);c.setUint32(42,off,true);
      cent.push(new Uint8Array(c.buffer),name);
      off+=30+name.length+data.length;
    }
    const csize=cent.reduce((a,u)=>a+u.length,0),e=new DataView(new ArrayBuffer(22));
    e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,csize,true);e.setUint32(16,off,true);
    return new Blob([...parts,...cent,new Uint8Array(e.buffer)],{type:mime});
  },
  /* 回傳 Map(檔名 → Uint8Array) */
  async read(blob){
    const u=new Uint8Array(await blob.arrayBuffer()),v=new DataView(u.buffer);let e=u.length-22;
    while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw new Error('不是 zip 檔');
    const n=v.getUint16(e+10,true);let p=v.getUint32(e+16,true);const out=new Map(),dec=new TextDecoder();
    for(let i=0;i<n;i++){
      const method=v.getUint16(p+10,true),csz=v.getUint32(p+20,true),nl=v.getUint16(p+28,true),xl=v.getUint16(p+30,true),cl=v.getUint16(p+32,true),lo=v.getUint32(p+42,true);
      const name=dec.decode(u.subarray(p+46,p+46+nl));p+=46+nl+xl+cl;
      const ds=lo+30+v.getUint16(lo+26,true)+v.getUint16(lo+28,true),raw=u.subarray(ds,ds+csz);
      out.set(name,method===8?await inflate(raw):raw.slice());
    }
    return out;
  }
};

/* ================= 圖片小工具 ================= */
/* 任何圖片/畫布 → {bytes(JPEG), w, h} */
G.jpeg=async(src,max=1600,q=.85)=>{
  let c;
  if(src instanceof HTMLCanvasElement&&Math.max(src.width,src.height)<=max)c=src;
  else{const im=src instanceof Blob?await G.blobImg(src):src;const W=im.naturalWidth||im.width,H=im.naturalHeight||im.height,s=Math.min(1,max/Math.max(W,H));
    c=document.createElement('canvas');c.width=Math.round(W*s);c.height=Math.round(H*s);c.getContext('2d').drawImage(im,0,0,c.width,c.height)}
  return {bytes:await G.u8(await G.canvasBlob(c,q)),w:c.width,h:c.height};
};

/* ================= WORD (.docx) ================= */
const CM=567,EMU=360000;
G.docx={
  /* opt: {landscape, margin(cm), font, size(pt)} */
  doc(opt={}){
    const font=opt.font||'標楷體',size=opt.size||12,imgs=[],body=[];let pid=0;
    const pageW=opt.landscape?29.7:21,pageH=opt.landscape?21:29.7,mg=opt.margin??1.8;
    const D={
      width:pageW-mg*2,height:pageH-mg*2,   // 內容可用寬高（公分）
      /* 文字段落：content = 字串 或 [{t,b,sz,color,u,i}]；opt {align,sz,b,color,after,before,line,indent,keep,shade} */
      P(content,o={}){
        const runs=(Array.isArray(content)?content:[{t:content}]).map(r=>typeof r==='string'?{t:r}:r);
        const pPr='<w:pPr>'+(o.keep?'<w:keepNext/>':'')+(o.pageBreakBefore?'<w:pageBreakBefore/>':'')+'<w:spacing w:before="'+Math.round((o.before||0)*20)+'" w:after="'+Math.round((o.after??2)*20)+'"'+(o.line?' w:line="'+Math.round(o.line*240)+'" w:lineRule="auto"':'')+'/>'+
          (o.indent?'<w:ind w:left="'+Math.round(o.indent*CM)+'"/>':'')+(o.shade?'<w:shd w:val="clear" w:color="auto" w:fill="'+o.shade+'"/>':'')+(o.align?'<w:jc w:val="'+({center:'center',right:'right',left:'left',both:'both'}[o.align])+'"/>':'')+'</w:pPr>';
        return '<w:p>'+pPr+runs.map(r=>{const b=r.b??o.b,sz=r.sz||o.sz,col=r.color||o.color;
          const rPr='<w:rPr><w:rFonts w:ascii="'+xe(r.font||font)+'" w:hAnsi="'+xe(r.font||font)+'" w:eastAsia="'+xe(r.font||font)+'"/>'+(b?'<w:b/>':'')+(r.i?'<w:i/>':'')+(r.u?'<w:u w:val="single"/>':'')+(col?'<w:color w:val="'+col.replace('#','')+'"/>':'')+(sz?'<w:sz w:val="'+Math.round(sz*2)+'"/><w:szCs w:val="'+Math.round(sz*2)+'"/>':'')+'</w:rPr>';
          return String(r.t??'').split('\n').map((line,i)=>'<w:r>'+rPr+(i?'<w:br/>':'')+'<w:t xml:space="preserve">'+xe(line)+'</w:t></w:r>').join('')}).join('')+'</w:p>';
      },
      /* 圖片段落：img = G.jpeg() 的結果；寬高（公分）只給一個會依比例算；opt.align */
      I(img,wCm,hCm,o={}){
        if(!img)return D.P('');
        if(wCm&&!hCm)hCm=wCm*img.h/img.w;else if(hCm&&!wCm)wCm=hCm*img.w/img.h;
        else if(wCm&&hCm&&o.fit!==false){const r=Math.min(wCm/img.w,hCm/img.h);wCm=img.w*r;hCm=img.h*r}
        const id=imgs.length+1,rid='rIdImg'+id,cx=Math.round(wCm*EMU),cy=Math.round(hCm*EMU);imgs.push({rid,name:'image'+id+'.jpeg',bytes:img.bytes});pid++;
        return '<w:p><w:pPr><w:spacing w:before="0" w:after="0"/><w:jc w:val="'+(o.align||'center')+'"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="'+cx+'" cy="'+cy+'"/><wp:docPr id="'+pid+'" name="Picture '+pid+'"/>'+
          '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="'+pid+'" name="image'+id+'.jpeg"/><pic:cNvPicPr/></pic:nvPicPr>'+
          '<pic:blipFill><a:blip r:embed="'+rid+'"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'+cx+'" cy="'+cy+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
      },
      /* 表格：rows = [ [cell,...] 或 {cells:[...], h:公分, header:true} ]
         cell = 字串 | {t:字串 或 c:[已產生的段落xml...], span, vmerge:'start'|'cont', shade:'EEEEEE', align, valign, b, sz, color}
         opt {widths:[公分...], border:true/false, borderColor, sz, align} */
      T(rows,o={}){
        const widths=o.widths||[D.width],tw=widths.map(w=>Math.round(w*CM)),bd=o.border===false?'nil':'single',bc=(o.borderColor||'000000').replace('#','');
        const B=['top','left','bottom','right','insideH','insideV'].map(k=>'<w:'+k+' w:val="'+bd+'" w:sz="'+(o.bsz||6)+'" w:space="0" w:color="'+bc+'"/>').join('');
        let x='<w:tbl><w:tblPr><w:tblW w:w="'+tw.reduce((a,b)=>a+b,0)+'" w:type="dxa"/><w:jc w:val="'+(o.align||'center')+'"/><w:tblLayout w:type="fixed"/><w:tblBorders>'+B+'</w:tblBorders><w:tblCellMar><w:top w:w="'+(o.pad??40)+'" w:type="dxa"/><w:left w:w="80" w:type="dxa"/><w:bottom w:w="'+(o.pad??40)+'" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>'+tw.map(w=>'<w:gridCol w:w="'+w+'"/>').join('')+'</w:tblGrid>';
        for(const row of rows){
          const R=Array.isArray(row)?{cells:row}:row;let col=0;
          x+='<w:tr><w:trPr><w:cantSplit/>'+(R.header?'<w:tblHeader/>':'')+(R.h?'<w:trHeight w:val="'+Math.round(R.h*CM)+'" w:hRule="'+(R.exact?'exact':'atLeast')+'"/>':'')+'</w:trPr>';
          for(const c0 of R.cells){
            const c=(c0==null||typeof c0!=='object')?{t:c0??''}:c0,span=c.span||1,w=tw.slice(col,col+span).reduce((a,b)=>a+b,0);col+=span;
            const paras=c.c?c.c.join(''):D.P(c.t??'',{align:c.align||o.cellAlign,b:c.b??(R.header?true:undefined),sz:c.sz||o.sz,color:c.color,after:0});
            x+='<w:tc><w:tcPr><w:tcW w:w="'+w+'" w:type="dxa"/>'+(span>1?'<w:gridSpan w:val="'+span+'"/>':'')+(c.vmerge?'<w:vMerge'+(c.vmerge==='start'?' w:val="restart"':'')+'/>':'')+
              ((c.shade||(R.header&&o.headShade))?'<w:shd w:val="clear" w:color="auto" w:fill="'+(c.shade||o.headShade)+'"/>':'')+'<w:vAlign w:val="'+(c.valign||o.valign||'center')+'"/></w:tcPr>'+(paras||'<w:p/>')+'</w:tc>';
          }
          x+='</w:tr>';
        }
        return x+'</w:tbl>';
      },
      BR(){return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>'},
      p(...a){body.push(D.P(...a));return D},
      img(...a){body.push(D.I(...a));return D},
      table(...a){body.push(D.T(...a));return D},
      raw(x){body.push(x);return D},
      pageBreak(){body.push(D.BR());return D},
      space(pt=6){body.push('<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="'+Math.round(pt*20)+'" w:lineRule="exact"/></w:pPr></w:p>');return D},
      async blob(){
        const sect='<w:sectPr><w:pgSz w:w="'+Math.round(pageW*CM)+'" w:h="'+Math.round(pageH*CM)+'"'+(opt.landscape?' w:orient="landscape"':'')+'/><w:pgMar w:top="'+Math.round(mg*CM)+'" w:right="'+Math.round(mg*CM)+'" w:bottom="'+Math.round(mg*CM)+'" w:left="'+Math.round(mg*CM)+'" w:header="567" w:footer="567" w:gutter="0"/>'+
          (opt.footer?'<w:footerReference w:type="default" r:id="rIdFt"/>':'')+'</w:sectPr>';
        const NS='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"';
        const doc='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document '+NS+'><w:body>'+body.join('')+(body.length?'':'<w:p/>')+sect+'</w:body></w:document>';
        const styles='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="'+xe(font)+'" w:hAnsi="'+xe(font)+'" w:eastAsia="'+xe(font)+'" w:cs="'+xe(font)+'"/><w:sz w:val="'+size*2+'"/><w:szCs w:val="'+size*2+'"/><w:lang w:val="en-US" w:eastAsia="zh-TW"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style></w:styles>';
        const footer=opt.footer?'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr '+NS+'><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:sz w:val="18"/></w:rPr><w:t xml:space="preserve">'+xe(opt.footer)+'  第 </w:t></w:r><w:r><w:rPr><w:sz w:val="18"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:sz w:val="18"/></w:rPr><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:rPr><w:sz w:val="18"/></w:rPr><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:rPr><w:sz w:val="18"/></w:rPr><w:t>1</w:t></w:r><w:r><w:rPr><w:sz w:val="18"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r><w:r><w:rPr><w:sz w:val="18"/></w:rPr><w:t xml:space="preserve"> 頁</w:t></w:r></w:p></w:ftr>':'';
        const rels='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdSt" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'+
          (opt.footer?'<Relationship Id="rIdFt" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>':'')+
          imgs.map(i=>'<Relationship Id="'+i.rid+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/'+i.name+'"/>').join('')+'</Relationships>';
        const ct='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpeg" ContentType="image/jpeg"/>'+
          '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>'+
          (opt.footer?'<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>':'')+
          '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>';
        const root='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>';
        const now=new Date().toISOString().slice(0,19)+'Z';
        const core='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>'+xe(opt.title||'')+'</dc:title><dc:creator>工地相機</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">'+now+'</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">'+now+'</dcterms:modified></cp:coreProperties>';
        const files=[{name:'[Content_Types].xml',data:ct},{name:'_rels/.rels',data:root},{name:'docProps/core.xml',data:core},{name:'word/document.xml',data:doc},{name:'word/styles.xml',data:styles},{name:'word/_rels/document.xml.rels',data:rels}];
        if(opt.footer)files.push({name:'word/footer1.xml',data:footer});
        imgs.forEach(i=>files.push({name:'word/media/'+i.name,data:i.bytes}));
        return G.zip.make(files,'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      }
    };
    return D;
  }
};

/* ================= EXCEL (.xlsx) =================
   sheets: [{name, title?, header:[...], rows:[[...]], widths:[字元寬...], foot:[[...]]}]
   儲存格可以是字串、數字，或 {v, b:粗體, n:數字格式('0.00')}                         */
const colName=i=>{let s='';i++;while(i){const m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=Math.floor((i-1)/26)}return s};
G.xlsx={async make(sheets){
  const styles='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="0.00"/></numFmts>'+
    '<fonts count="3"><font><sz val="12"/><name val="Microsoft JhengHei"/></font><font><b/><sz val="12"/><name val="Microsoft JhengHei"/></font><font><b/><sz val="16"/><name val="Microsoft JhengHei"/></font></fonts>'+
    '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFCE9A6"/><bgColor indexed="64"/></patternFill></fill></fills>'+
    '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FF999999"/></left><right style="thin"><color rgb="FF999999"/></right><top style="thin"><color rgb="FF999999"/></top><bottom style="thin"><color rgb="FF999999"/></bottom><diagonal/></border></borders>'+
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6">'+
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'+
    '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>'+
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>'+
    '<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>'+
    '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>'+
    '<xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>'+
    '</cellXfs></styleSheet>';
  const files=[{name:'xl/styles.xml',data:styles}];
  const used=new Set();
  sheets.forEach((sh,si)=>{
    let r=0;const rowsXml=[],merges=[],ncol=Math.max(sh.header?.length||0,...(sh.rows||[]).map(x=>x.length),1);
    const cell=(v,ci,ri,st)=>{const ref=colName(ci)+(ri+1);let o=v;if(o==null||typeof o!=='object')o={v:o};
      const s=o.b?5:(typeof o.v==='number'&&o.n?3:st);
      if(typeof o.v==='number'&&isFinite(o.v))return '<c r="'+ref+'" s="'+s+'"><v>'+o.v+'</v></c>';
      return '<c r="'+ref+'" s="'+s+'" t="inlineStr"><is><t xml:space="preserve">'+xe(o.v??'')+'</t></is></c>'};
    if(sh.title){rowsXml.push('<row r="1" ht="26" customHeight="1">'+cell(sh.title,0,0,4)+'</row>');if(ncol>1)merges.push('A1:'+colName(ncol-1)+'1');r=1}
    if(sh.sub){rowsXml.push('<row r="'+(r+1)+'">'+cell(sh.sub,0,r,0)+'</row>');if(ncol>1)merges.push('A'+(r+1)+':'+colName(ncol-1)+(r+1));r++}
    const headRow=sh.header?r:-1;
    if(sh.header){rowsXml.push('<row r="'+(r+1)+'">'+sh.header.map((h,ci)=>cell(h,ci,r,1)).join('')+'</row>');r++}
    for(const row of [...(sh.rows||[]),...(sh.foot||[])]){rowsXml.push('<row r="'+(r+1)+'">'+row.map((v,ci)=>cell(v,ci,r,2)).join('')+'</row>');r++}
    const cols=(sh.widths||[]).map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('');
    const pane=headRow>=0?'<sheetViews><sheetView workbookViewId="0"><pane ySplit="'+(headRow+1)+'" topLeftCell="A'+(headRow+2)+'" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>':'';
    files.push({name:'xl/worksheets/sheet'+(si+1)+'.xml',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'+pane+(cols?'<cols>'+cols+'</cols>':'')+'<sheetData>'+rowsXml.join('')+'</sheetData>'+(merges.length?'<mergeCells count="'+merges.length+'">'+merges.map(m=>'<mergeCell ref="'+m+'"/>').join('')+'</mergeCells>':'')+'<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="'+(sh.landscape?'landscape':'portrait')+'"/></worksheet>'});
  });
  const names=sheets.map((s,i)=>{let n=String(s.name||('工作表'+(i+1))).replace(/[\\/?*\[\]:]/g,'').slice(0,31)||('工作表'+(i+1));while(used.has(n))n=n.slice(0,28)+'_'+i;used.add(n);return n});
  files.push({name:'xl/workbook.xml',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'+names.map((n,i)=>'<sheet name="'+xe(n)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>'});
  files.push({name:'xl/_rels/workbook.xml.rels',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+names.map((n,i)=>'<Relationship Id="rId'+(i+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rIdS" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'});
  files.push({name:'_rels/.rels',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'});
  files.push({name:'[Content_Types].xml',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+names.map((n,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>'});
  files.reverse();
  return G.zip.make(files,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}};

/* ================= PDF =================
   pages: [{jpeg:{bytes,w,h}, pw, ph}]  pw/ph 為頁面大小（pt），沒給就用 A4 依圖片方向  */
G.pdf={async make(pages){
  const parts=[],offs=[];let len=0;
  const add=x=>{const u=typeof x==='string'?enc.encode(x):x;parts.push(u);len+=u.length};
  const obj=(n,body)=>{offs[n]=len;add(n+' 0 obj\n');if(Array.isArray(body))body.forEach(add);else add(body);add('\nendobj\n')};
  add('%PDF-1.4\n');add(new Uint8Array([37,226,227,207,211,10]));
  const N=pages.length,kids=[];
  pages.forEach((p,i)=>{
    const land=p.jpeg.w>p.jpeg.h,pw=p.pw||(land?841.89:595.28),ph=p.ph||(land?595.28:841.89);
    const s=Math.min(pw/p.jpeg.w,ph/p.jpeg.h),w=p.jpeg.w*s,h=p.jpeg.h*s,x=(pw-w)/2,y=(ph-h)/2;
    const po=3+i*3,io=po+1,co=po+2;kids.push(po+' 0 R');
    const cs='q '+w.toFixed(2)+' 0 0 '+h.toFixed(2)+' '+x.toFixed(2)+' '+y.toFixed(2)+' cm /Im'+i+' Do Q';
    obj(po,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+pw.toFixed(2)+' '+ph.toFixed(2)+'] /Resources << /XObject << /Im'+i+' '+io+' 0 R >> >> /Contents '+co+' 0 R >>');
    obj(io,['<< /Type /XObject /Subtype /Image /Width '+p.jpeg.w+' /Height '+p.jpeg.h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+p.jpeg.bytes.length+' >>\nstream\n',p.jpeg.bytes,'\nendstream']);
    obj(co,'<< /Length '+cs.length+' >>\nstream\n'+cs+'\nendstream');
  });
  obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
  obj(2,'<< /Type /Pages /Kids ['+kids.join(' ')+'] /Count '+N+' >>');
  const total=3+N*3,xref=len;
  let x='xref\n0 '+total+'\n0000000000 65535 f \n';for(let i=1;i<total;i++)x+=String(offs[i]).padStart(10,'0')+' 00000 n \n';
  add(x+'trailer\n<< /Size '+total+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF');
  return new Blob(parts,{type:'application/pdf'});
}};
})();
