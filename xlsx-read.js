// 엑셀(.xlsx)에서 사용 중인 IP만 뽑는다. 외부 라이브러리와 서버 전송 없이 브라우저 안에서만 동작한다.
const IpExcel=(()=>{
async function unzip(buf){
 const v=new DataView(buf),u=new Uint8Array(buf),td=new TextDecoder(),files={};
 let e=buf.byteLength-22;while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;
 if(e<0)throw Error('엑셀(.xlsx) 파일이 아니거나 암호가 걸려 있습니다.');
 let p=v.getUint32(e+16,true);
 for(let n=v.getUint16(e+10,true);n--;){
  const method=v.getUint16(p+10,true),size=v.getUint32(p+20,true),nl=v.getUint16(p+28,true),h=v.getUint32(p+42,true);
  const name=td.decode(u.subarray(p+46,p+46+nl)),at=h+30+v.getUint16(h+26,true)+v.getUint16(h+28,true);
  files[name]=async()=>{const raw=u.subarray(at,at+size);
   return method?new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text():td.decode(raw)};
  p+=46+nl+v.getUint16(p+30,true)+v.getUint16(p+32,true)}
 return files}
const xml=t=>new DOMParser().parseFromString(t,'application/xml');
const tags=(n,t)=>[...n.getElementsByTagNameNS('*',t)];
// 윗주(rPh)는 셀 내용이 아니므로 뺀다
const text=n=>tags(n,'t').filter(t=>t.parentNode.localName!=='rPh').map(t=>t.textContent).join('');
async function rows(buf){
 const z=await unzip(buf),shared=z['xl/sharedStrings.xml']?tags(xml(await z['xl/sharedStrings.xml']()),'si').map(text):[],out=[];
 for(const name in z)if(/^xl\/worksheets\/[^/]+\.xml$/.test(name))
  for(const r of tags(xml(await z[name]()),'row'))
   out.push(tags(r,'c').map(c=>{const t=c.getAttribute('t');if(t==='inlineStr')return text(c);const s=tags(c,'v')[0]?.textContent??'';return t==='s'?shared[+s]??'':s}).filter(Boolean));
 return out}
const pack=s=>{const o=[];for(const x of[...s].sort((a,b)=>a-b)){const l=o.at(-1);if(l&&x===l[1]+1)l[1]=x;else o.push([x,x])}return o.map(([a,b])=>a===b?a:a+'-'+b).join(' ')};
function collect(cfg,all){
 const nets=new Set(Object.values(cfg.groups).flatMap(f=>Object.values(f))),B={};
 for(const n of nets)B[n]={used:new Set,no:new Set,yes:new Set,ex:new Set,block:new Set};
 const each=(list,f)=>{for(const ip of list||[]){const i=ip.lastIndexOf('.'),b=B[ip.slice(0,i)];if(b)f(b,+ip.slice(i+1))}};
 each(cfg.blocked,(b,i)=>b.block.add(i));
 for(const row of all){
  if((cfg.skipRowWords||[]).some(w=>row.some(c=>c.includes(w))))continue;
  const flag=row.map(c=>/^(YES|NO)\s*\(/.exec(c)?.[1]).find(Boolean),ex=!!cfg.excludeWord&&row.some(c=>c.trim()===cfg.excludeWord);
  for(let c of row){for(const[a,b]of cfg.replace||[])c=c.replaceAll(a,b);
   for(const m of c.matchAll(/(?<![\d.])(\d+)\.\s*(\d+)\.\s*(\d+)\.\s*(\d+)(?![\d.])/g)){const b=B[m.slice(1,4).join('.')],i=+m[4];
    if(!b||i<1||i>254||b.block.has(i))continue;b.used.add(i);if(flag==='YES')b.yes.add(i);if(flag==='NO')b.no.add(i);if(ex)b.ex.add(i)}}}
 each(cfg.free,(b,i)=>{for(const k of['used','no','ex'])b[k].delete(i)});
 const bands={};for(const n in B){const b=B[n];bands[n]={used:pack(b.used),no:pack([...b.no].filter(i=>!b.yes.has(i)&&!b.ex.has(i))),ex:pack(b.ex),block:pack(b.block)}}
 return bands}
async function load(files){
 const js=files.filter(f=>/\.json$/i.test(f.name)),xs=files.filter(f=>/\.xlsx$/i.test(f.name));
 if(js.length!==1||!xs.length)throw Error('설정 파일(.json) 1개와 엑셀(.xlsx) 1개 이상을 함께 골라 주세요.');
 let cfg;try{cfg=JSON.parse(await js[0].text())}catch{throw Error('설정 파일을 읽을 수 없습니다. JSON 형식을 확인해 주세요.')}
 if(!cfg?.groups||!Object.values(cfg.groups).every(f=>f&&typeof f==='object'&&Object.values(f).every(n=>/^\d+\.\d+\.\d+$/.test(n))))throw Error('설정 파일의 groups에 소속, 층, IP 앞 세 자리를 적어 주세요.');
 const all=[];for(const f of xs){try{for(const r of await rows(await f.arrayBuffer()))all.push(r)}catch(e){throw Error(`${f.name}: 읽지 못했습니다. ${e.message}`)}}
 const bands=collect(cfg,all);
 if(!Object.values(bands).some(b=>b.used))throw Error('엑셀에서 설정한 대역의 IP를 찾지 못했습니다. 설정 파일의 대역을 확인해 주세요.');
 return{note:`불러온 엑셀 ${xs.length}개 기준입니다.`,groups:cfg.groups,bands}}
return{load}})();
