// 사용 처리한 IP 목록을 PDF로 만든다. 한글이 깨지지 않도록 쪽마다 그림으로 그려 넣고, 모두 브라우저 안에서 처리한다.
const IpPdf=(()=>{
const W=1654,H=2339,M=120,ROW=58,LINE=40; // A4, 200dpi
const FONT='"IBM Plex Sans KR","Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
const COLS=[['번호',0],['소속',90],['층',240],['IP',340],['전화번호',590],['처리한 날짜',820],['메모',1020]];
const MEMO=W-M*2-1020-24;
function wrap(c,t,w){const o=[];let l='';for(const ch of t){if(l&&c.measureText(l+ch).width>w){o.push(l);l=ch.trimStart()}else l+=ch}if(l)o.push(l);return o.length?o:['']}
async function pages(rows,day,noun){
 const all=noun+'사용 처리된 목록전화번호소속층날짜메모출력일개쪽'+rows.map(r=>r.org+r.floor+r.memo).join('');
 // 글꼴을 못 받으면 기기 글꼴로 그린다
 try{await Promise.race([Promise.all([400,700].map(w=>document.fonts.load(`${w} 28px "IBM Plex Sans KR"`,all))),new Promise(r=>setTimeout(r,4000))])}catch{}
 const out=[];let c,y;
 const text=(t,x,yy,w=400,s=28,col='#14110f')=>{c.font=`${w} ${s}px ${FONT}`;c.fillStyle=col;c.fillText(t,x,yy)};
 const page=()=>{const v=document.createElement('canvas');v.width=W;v.height=H;c=v.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,W,H);out.push(v);y=M;
  if(out.length===1){text(`사용 처리된 ${noun} 목록`,M,y+50,700,58);text(`출력일 ${day}    총 ${rows.length}개`,M,y+110,400,28,'#625a55');y+=160}
  c.fillStyle='#14110f';c.fillRect(M,y,W-M*2,ROW);for(const[n,x]of COLS)text(n,M+16+x,y+39,700,26,'#fff');y+=ROW};
 page();
 rows.forEach((r,i)=>{c.font=`400 28px ${FONT}`;const memo=wrap(c,r.memo||'',MEMO),h=ROW+(memo.length-1)*LINE;
  if(y+h>H-M-50)page();
  const v=[String(i+1),r.org,r.floor+'층',r.ip,r.tel||'',r.date||''];v.forEach((t,k)=>text(t,M+16+COLS[k][1],y+39,k===3||k===4?700:400));memo.forEach((t,k)=>text(t,M+16+COLS[6][1],y+39+k*LINE));
  y+=h;c.fillStyle='#d8d1cc';c.fillRect(M,y-1,W-M*2,2)});
 out.forEach((v,i)=>{c=v.getContext('2d');c.textAlign='center';text(`${i+1} / ${out.length}쪽`,W/2,H-70,400,24,'#625a55')});
 return out}
async function make(rows,day,noun='IP'){
 const parts=[],at=[];let pos=0;const enc=new TextEncoder(),put=d=>{const b=typeof d==='string'?enc.encode(d):d;parts.push(b);pos+=b.length};
 const obj=(n,f)=>{at[n]=pos;put(n+' 0 obj\n');f();put('\nendobj\n')};
 const cs=await pages(rows,day,noun),n=cs.length;
 put('%PDF-1.4\n');obj(1,()=>put('<</Type/Catalog/Pages 2 0 R>>'));
 obj(2,()=>put(`<</Type/Pages/Count ${n}/Kids[${cs.map((_,i)=>3+i*3+' 0 R').join(' ')}]>>`));
 for(let i=0;i<n;i++){const p=3+i*3,blob=await new Promise(r=>cs[i].toBlob(r,'image/jpeg',.92));if(!blob)throw Error('쪽 그림을 만들지 못했습니다.');
  const jpg=new Uint8Array(await blob.arrayBuffer()),draw='q 595.28 0 0 841.89 0 0 cm /I Do Q';cs[i].width=0;
  obj(p,()=>put(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Resources<</XObject<</I ${p+2} 0 R>>>>/Contents ${p+1} 0 R>>`));
  obj(p+1,()=>put(`<</Length ${draw.length}>>stream\n${draw}\nendstream`));
  obj(p+2,()=>{put(`<</Type/XObject/Subtype/Image/Width ${W}/Height ${H}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>stream\n`);put(jpg);put('\nendstream')})}
 const x=pos;put(`xref\n0 ${at.length}\n0000000000 65535 f \n`+at.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<</Size ${at.length}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF\n`);
 return new Blob(parts,{type:'application/pdf'})}
// 저장했으면 true, 사용자가 취소했으면 false
async function save(blob,name){
 if(window.claude){const d=await window.claude.use?.('downloads');const no=Error('이 화면에서는 파일을 저장할 수 없습니다. PC 브라우저에서 열어 주세요.');no.shown=true;if(!d)throw no;
  try{await d.save({filename:name,data:blob});return true}catch(e){if(e.code==='declined')return false;throw e.code==='rate_limited'?e:no}}
 const ios=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1),file=new File([blob],name,{type:'application/pdf'});
 if(ios&&navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file]});return true}catch(e){if(e.name==='AbortError')return false}}
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);return true}
return{make,save}})();
