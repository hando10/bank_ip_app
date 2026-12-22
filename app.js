const APP_VERSION='e1a52246';
// 브라우저가 예전 index.html을 갖고 있으면 새로 받아 한 번만 다시 연다
const stale=!window.claude&&document.documentElement.dataset.v!==APP_VERSION;
if(stale){let again=false;try{again=sessionStorage.getItem('ip-reload')!==APP_VERSION;sessionStorage.setItem('ip-reload',APP_VERSION)}catch{}
 if(again)fetch(location.href,{cache:'reload'}).catch(()=>{}).then(()=>location.reload())}
{
const $=i=>document.getElementById(i);
const nums=s=>new Set(s.split(' ').filter(Boolean).flatMap(p=>{const[a,b=a]=p.split('-').map(Number);return Array.from({length:b-a+1},(_,i)=>a+i)}));
// DATA 형식은 data.js 참고. 번호 묶음은 "31-40 45" 같은 문자열이다
let DATA,BANDS,FLOORS;
function useData(d){DATA=d;FLOORS=d.groups;BANDS={};
 for(const n of new Set(Object.values(FLOORS).flatMap(f=>Object.values(f)))){const b=BANDS[n]={};for(const k of['used','no','ex','block'])b[k]=nums(d.bands[n]?.[k]||'');b.first=b.used.size?Math.min(...b.used):1;b.last=b.used.size?Math.max(...b.used):0}}
useData(window.IP_DATA);
const CLOUD=!window.claude&&!!window.FIREBASE_CONFIG&&!!IP_DATA.sample;
let acct={state:'checking'}; // 로그인 상태: checking, out, in, denied, error
const localData=()=>{try{return JSON.parse(localStorage.getItem('ip-data'))}catch{return null}};
if(IP_DATA.sample&&!CLOUD){const d=localData();if(d)useData(d)}
const NAME={used:'사용 중',no:'사용 중 (전화 상태 NO)',ex:'사용 중 (비고 "제외")',block:'서버 또는 사용금지',mine:'내가 사용 처리함',low:'비워 두는 앞번호',free:'비어 있음',rec:'추천'};
let st={org:null,floor:null,n:'1',mode:'gap',useno:false},manual=null,marks={},db=null,ready=false,busy=false,recent=[],chosen=null; // recent: 방금 사용 처리한 IP, chosen: 번호판에서 누른 사용 처리 IP
try{Object.assign(st,JSON.parse(localStorage.getItem('ip-pick')||'{}'))}catch{}
const net=()=>FLOORS[st.org]?.[st.floor];
const id=ip=>ip.replaceAll('.','-');
function kind(nw,i){const b=BANDS[nw];
 const m=marks[id(nw+'.'+i)];if(m)return m.done?'used':'mine';
 if(b.block.has(i))return'block';
 if(b.ex.has(i))return'ex';
 if(b.no.has(i))return st.useno?'free':'no';
 if(b.used.has(i))return'used';
 return i<b.first?'low':'free'}
function recommend(nw){const o=[],b=BANDS[nw];
 const last=Math.max(b.last,...Object.values(marks).filter(m=>m.ip.startsWith(nw+'.')).map(m=>+m.ip.split('.')[3]));
 for(let i=st.mode==='end'?last+1:b.first;i<255&&o.length<+st.n;i++)if(kind(nw,i)==='free')o.push(i);
 return o}
function current(){const nw=net();if(!nw)return[];if(manual&&kind(nw,manual)!=='free')manual=null;return(manual?[manual]:recommend(nw)).map(i=>nw+'.'+i)}
const btn=(t,on,f)=>{const b=document.createElement('button');b.textContent=t;b.setAttribute('aria-pressed',on);b.onclick=f;return b};
const say=t=>$('msg').textContent=t;
function save(){try{localStorage.setItem('ip-pick',JSON.stringify(st))}catch{}}
// 취소할 대상: 번호판에서 누른 IP가 먼저, 없으면 방금 처리한 IP
const undoable=()=>(chosen?[chosen]:recent).filter(ip=>marks[id(ip)]&&!marks[id(ip)].done&&ip.startsWith(net()+'.'));
async function release(ips){if(busy)return;busy=true;draw();let done=0;
 try{for(const ip of ips){await db.doc('marks/'+id(ip)).delete();done++}say((ips.length>1?done+'개의':ips[0])+' 사용 처리를 취소했습니다. 다시 추천에 나옵니다.')}
 catch{say(`${ips.length}개 중 ${done}개만 취소했습니다. 다시 눌러 주세요.`)}
 busy=false;chosen=null;draw()}
function set(o){Object.assign(st,o);manual=chosen=null;save();say('');draw()}
// 지금 데이터의 대역에 속한 사용 처리 IP를 소속, 층, 번호 순으로
function sortRows(rows){const os=Object.keys(FLOORS),num=ip=>+ip.split('.')[3];
 return rows.filter(m=>BANDS[m.ip.slice(0,m.ip.lastIndexOf('.'))]).sort((a,b)=>os.indexOf(a.org)-os.indexOf(b.org)||a.floor-b.floor||num(a.ip)-num(b.ip))}
const usedRows=()=>sortRows(Object.values(marks).filter(m=>!m.done)); // 아직 PDF로 꺼내지 않은 것
function drawUsed(){drawDone();const rows=usedRows();$('uh').textContent=`사용 처리된 IP ${rows.length}개`;$('none').hidden=!!rows.length;$('pdf').disabled=making;
 $('mine').replaceChildren(...rows.map(m=>{const l=document.createElement('li');for(const t of[m.ip,`${m.org} ${m.floor}층`,m.date,m.memo]){const s=document.createElement('span');s.textContent=t||'';l.append(s)}
  const b=btn('사용 취소',false,async()=>{await release([m.ip]);$('pmsg').textContent=$('msg').textContent});b.removeAttribute('aria-pressed');b.disabled=busy||making;b.ariaLabel=m.ip+' 사용 취소';l.append(b);return l}))}
let making=false;
const stamp=(d=new Date())=>{const p=x=>String(x).padStart(2,'0');return`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`};
const pnote=t=>$('pmsg').textContent=t;
// PDF로 꺼낸 묶음: done(꺼낸 시각)이 같은 IP끼리
function drawDone(){const g=new Map();for(const m of sortRows(Object.values(marks).filter(m=>m.done))){if(!g.has(m.done))g.set(m.done,[]);g.get(m.done).push(m)}
 const n=[...g.values()].reduce((a,r)=>a+r.length,0);$('dbox').hidden=!n;$('dh').textContent=`PDF로 꺼내 사용 중으로 바꾼 IP ${n}개`;
 $('done').replaceChildren(...[...g].sort((a,b)=>a[0]<b[0]?1:-1).map(([t,rows])=>{const l=document.createElement('li'),s=document.createElement('span'),d=document.createElement('div');d.className='row';
  s.textContent=`${t.slice(0,16)}, ${rows.length}개: ${rows.map(m=>m.ip).join(', ')}`;
  for(const[x,f]of[['PDF 다시 꺼내기',()=>exportPdf(rows,t)],['되돌리기',()=>setDone(rows,null)]]){const b=btn(x,false,f);b.removeAttribute('aria-pressed');b.disabled=making||!ready;d.append(b)}
  l.append(s,d);return l}))}
async function exportPdf(rows,t){making=true;drawUsed();pnote('PDF를 만드는 중입니다.');let ok=false;
 try{ok=await IpPdf.save(await IpPdf.make(rows,t.slice(0,10)),`사용처리된_IP_${t.slice(0,10)}.pdf`);pnote(ok?'PDF를 내보냈습니다.':'PDF 저장을 취소했습니다. 바뀐 것은 없습니다.')}
 catch(x){pnote((x.shown?x.message:'PDF를 저장하지 못했습니다. 잠시 뒤 다시 눌러 주세요.')+' 바뀐 것은 없습니다.');console.error(x)}
 making=false;drawUsed();return ok}
// t가 있으면 사용 중으로, 없으면 "내가 사용 처리함"으로 되돌린다
async function setDone(rows,t){making=true;drawUsed();let n=0;
 try{for(const m of rows){const ref=db.doc('marks/'+id(m.ip));if((await ref.get()).exists){const{done,...o}=m;await ref.set(t?{...o,done:t}:o)}n++}
  pnote(t?`PDF를 내보내고 ${n}개를 사용 중으로 바꿨습니다.`:`${n}개를 "내가 사용 처리함"으로 되돌렸습니다.`)}
 catch{pnote(`${rows.length}개 중 ${n}개만 바꿨습니다. `+(t?'남은 IP는 PDF 버튼을 다시 눌러 주세요.':'다시 눌러 주세요.'))}
 making=false;draw()}
let asking=[];
// 꺼낼 IP가 없을 때도 이유를 창으로 알려 준다
$('pdf').onclick=()=>{asking=ready?usedRows():[];const n=asking.length,old=Object.values(marks).some(m=>m.done);
 $('askt').textContent=n?`IP ${n}개를 사용 중으로 바꿔도 괜찮을까요?`:ready?'PDF로 꺼낼 IP가 없습니다.':'저장된 목록을 아직 불러오지 못했습니다.';
 $('askp').textContent=n?'PDF를 꺼낸 뒤 이 IP들은 "내가 사용 처리함" 대신 "사용 중"으로 표시되고, 위 칸에서 빠집니다. 나중에 되돌릴 수 있습니다.'
  :!ready?'잠시 뒤 다시 누르거나 새로고침해 주세요.':'소속과 층을 고르고 추천받은 IP에서 "사용 처리"를 먼저 눌러 주세요.'+(old?' 전에 꺼낸 목록은 아래 "PDF로 꺼내 사용 중으로 바꾼 IP"에서 다시 꺼낼 수 있습니다.':'');
 $('yes').hidden=!n;$('no').textContent=n?'아니요':'확인';$('ask').showModal()};
$('no').onclick=()=>$('ask').close();
$('yes').onclick=async()=>{$('ask').close();const rows=asking,t=stamp();if(await exportPdf(rows,t))await setDone(rows,t)};
function drawAcct(){const s=acct.state,inn=s==='in'||s==='denied'||s==='error'&&!!acct.email;$('acct').hidden=false;
 $('who').textContent={checking:'로그인 상태를 확인하는 중입니다.',out:'지금은 가짜 예시 데이터입니다. 로그인하면 함께 쓰는 데이터를 볼 수 있습니다.',in:`${acct.email} 계정으로 로그인했습니다.`,denied:`${acct.email} 계정은 허용되지 않았습니다. 가짜 예시 데이터만 보입니다.`,error:'서버에 연결하지 못했습니다. 인터넷을 확인하고 새로고침해 주세요. 가짜 예시 데이터만 보입니다.'}[s];
 $('login').hidden=s!=='out';$('pwbox').hidden=!window.FIREBASE_PASSWORD_LOGIN;$('logout').hidden=!inn;if(s!=='out')$('amsg').textContent='';
 $('where').textContent='파일은 이 브라우저에서 읽고, 뽑아낸 IP 번호만 함께 쓰는 저장소에 올립니다.';$('push').hidden=!DATA.sample||!localData()}
function draw(){
 drawUsed();
 if(document.activeElement!==$('n'))$('n').value=st.n;$('minus').disabled=+st.n<=1;$('plus').disabled=+st.n>=100;
 $('orgs').replaceChildren(...Object.keys(FLOORS).map(o=>btn(o,o===st.org,()=>set({org:o,floor:null}))));
 $('floors').replaceChildren(...Object.keys(FLOORS[st.org]||{}).map(f=>btn(f+'층',f===String(st.floor),()=>set({floor:f}))));
 $('need').hidden=!!st.floor;$('need').textContent=st.org?'층을 고르면 빈 IP를 추천합니다.':'소속을 먼저 골라 주세요.';
 $('load').hidden=!IP_DATA.sample||CLOUD&&acct.state!=='in';$('src').textContent=DATA.sample?'지금은 가짜 예시 데이터입니다.':CLOUD?'함께 쓰는 데이터를 보고 있습니다.':'불러온 데이터를 쓰고 있습니다.';$('reset').hidden=!!DATA.sample||CLOUD;if(CLOUD)drawAcct();$('note').textContent=DATA.note||'';
 const nw=net();$('out').hidden=!nw;if(!nw)return;
 const b=BANDS[nw],ips=current(),rec=new Set(ips);
 const same=Object.keys(FLOORS[st.org]).filter(f=>FLOORS[st.org][f]===nw),share=same.length>1?` (${same.map(f=>f+'층').join(', ')}이 함께 쓰는 대역)`:'';
 $('cap').textContent=`${st.org} ${st.floor}층 ${manual?'직접 고른 IP':'추천 IP '+ips.length+'개'}${share}`;
 const e=$('ip');e.className=!ips.length?'none':ips.length>1?'many':'';
 e.replaceChildren(...(ips.length?ips:['조건에 맞는 빈 IP가 없습니다. 추천 순서를 바꿔 보세요.']).map(t=>{const d=document.createElement('div');d.textContent=t;return d}));
 $('copy').disabled=!ips.length;$('take').disabled=!ips.length||!ready||busy;$('back').hidden=!manual;
 const un=undoable();$('undo').hidden=!un.length;$('undo').disabled=busy||!ready;$('undo').textContent=chosen?`${chosen} 사용 취소`:`방금 처리한 ${un.length}개 취소`;
 if(!manual&&ips.length&&ips.length<+st.n)say(`${st.n}개를 요청했지만 빈 IP가 ${ips.length}개뿐입니다.`);
 $('mode').value=st.mode;$('useno').checked=st.useno;
 $('lno').hidden=!b.no.size;$('lno').lastChild.textContent=`상태가 NO인 전화 IP ${b.no.size}개도 추천`;
 const seen=new Set(),cells=[];let free=0;
 for(let i=1;i<255;i++){let k=kind(nw,i);if(k==='free')free++;const base=k;if(rec.has(nw+'.'+i))k='rec';seen.add(k);
  const c=document.createElement('button');c.textContent=i;c.className=k==='ex'?'no':k;c.title=c.ariaLabel=`${nw}.${i} ${NAME[k]}`;
  c.onclick=()=>{chosen=base==='mine'?nw+'.'+i:null;if(base==='free'){manual=i;say('')}else say(`${nw}.${i}: ${NAME[base]}`+(marks[id(nw+'.'+i)]?.memo?`, ${marks[id(nw+'.'+i)].memo}`:''));draw();if(innerWidth<900||scrollY>300)$('cap').scrollIntoView({block:'start'})};cells.push(c)}
 $('map').replaceChildren(...cells);
 $('mt').textContent=`${nw}.x 번호판, 추천 가능한 빈 번호 ${free}개`;
 $('keys').replaceChildren(...['rec','free','used','no','ex','mine','block','low'].filter(k=>seen.has(k)).map(k=>{const s=document.createElement('span'),q=document.createElement('i');q.className='k '+(k==='ex'?'no':k);s.append(q,NAME[k]);return s}));
}
const count=v=>Math.min(100,Math.max(1,Math.round(+v)||1));
$('n').oninput=e=>{if(e.target.value)set({n:count(e.target.value)})};$('n').onchange=e=>{e.target.value=st.n};$('n').onfocus=e=>e.target.select();
$('minus').onclick=()=>set({n:count(+st.n-1)});$('plus').onclick=()=>set({n:count(+st.n+1)});$('mode').onchange=e=>set({mode:e.target.value});
$('useno').onchange=e=>set({useno:e.target.checked});
$('undo').onclick=()=>release(undoable());
$('back').onclick=()=>{manual=null;say('');draw()};
$('copy').onclick=async()=>{const t=current().join('\n');try{await navigator.clipboard.writeText(t);say('복사했습니다.')}catch{say('복사가 막혀 있습니다. IP를 눌러 선택한 뒤 직접 복사해 주세요.')}};
$('take').onclick=async()=>{const ips=current(),d=new Date(),p=x=>String(x).padStart(2,'0'),memo=$('memo').value.trim(),org=st.org,floor=st.floor;busy=true;chosen=null;recent=[];draw();let done=0,taken=[];
 try{for(const ip of ips){const ref=db.doc('marks/'+id(ip)),m={ip,org,floor:String(floor),memo,date:`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`};
  if(ref.create?!await ref.create(m):(await ref.get()).exists){taken.push(ip);continue}
  if(!ref.create)await ref.set(m);done++;recent.push(ip)}
  $('memo').value='';manual=null;say(`${done}개를 사용 처리했습니다. 다음 빈 IP를 추천합니다.`+(taken.length?` 이미 처리된 IP: ${taken.join(', ')}`:''))}
 catch{say(`저장하지 못했습니다. ${done}개만 사용 처리됐습니다. 다시 눌러 주세요.`)}
 busy=false;draw()};
// 파일을 하나씩 골라도 picked에 모아 두었다가 함께 읽는다
let picked=[],cfgInfo=null,loading=false;
const isCfg=f=>/\.json$/i.test(f.name),excels=()=>picked.filter(f=>!isCfg(f));
async function addFiles(list){if(loading)return;const skipped=[];
 for(const f of list){if(!/\.(json|xlsx)$/i.test(f.name)){skipped.push(f.name);continue}
  picked=picked.filter(p=>isCfg(f)?!isCfg(p):p.name!==f.name);picked.push(f)}
 await readCfg();$('lmsg').textContent=skipped.length?`읽을 수 없는 형식입니다: ${skipped.join(', ')}. 설정 파일은 .json, 엑셀은 .xlsx로 저장해 주세요.`:'';drawFiles();
 // 설정 파일에 엑셀 개수가 적혀 있으면 다 모였을 때 바로 적용한다
 if(!skipped.length&&cfgInfo?.need&&excels().length===cfgInfo.need)apply()}
async function readCfg(){const c=picked.find(isCfg);cfgInfo=null;if(!c)return;try{const n=JSON.parse(await c.text())?.excelCount;cfgInfo={need:Number.isInteger(n)&&n>0?n:0}}catch{cfgInfo={need:0}}}
function drawFiles(){const x=excels(),c=picked.find(isCfg),need=cfgInfo?.need||0,left=need-x.length;
 const li=(t,f)=>{const l=document.createElement('li'),s=document.createElement('span');s.textContent=t;l.append(s);if(f){const b=btn('빼기',false,async()=>{picked=picked.filter(p=>p!==f);await readCfg();$('lmsg').textContent='';drawFiles()});b.removeAttribute('aria-pressed');b.ariaLabel=f.name+' 빼기';b.disabled=loading;l.append(b)}else l.className='todo';return l};
 $('picked').hidden=$('apply').hidden=!picked.length;
 $('picked').replaceChildren(li(c?'✓ 설정 파일: '+c.name:'아직 없음: 설정 파일(.json)',c),...x.map(f=>li('✓ 엑셀: '+f.name,f)),...(x.length&&left<=0?[]:x.length&&!need?[]:[li(need?`아직 없음: 엑셀(.xlsx) ${left}개`:'아직 없음: 엑셀(.xlsx)')]));
 $('apply').disabled=loading||!c||!x.length||left>0;$('apply').textContent=x.length?`엑셀 ${x.length}개로 적용`:'적용';
 $('hint').hidden=!(c&&x.length&&!need)}
async function apply(){if(loading)return;loading=true;drawFiles();$('lmsg').textContent='읽는 중입니다.';
 try{const d=await IpExcel.load(picked);let kept=true;if(CLOUD)await IpCloud.saveData(d);else try{localStorage.setItem('ip-data',JSON.stringify(d))}catch{kept=false}
  useData(d);if(CLOUD)attach(IpCloud.store);
  set({org:null,floor:null});$('lmsg').textContent=`불러왔습니다. 엑셀 ${excels().length}개에서 사용 중인 IP ${Object.values(BANDS).reduce((a,b)=>a+b.used.size,0)}개를 찾았습니다.`+(kept?'':' 저장 공간을 쓸 수 없어 새로고침하면 사라집니다.')}
 catch(x){$('lmsg').textContent=x.message}
 loading=false;drawFiles()}
$('files').onchange=e=>{const l=[...e.target.files];e.target.value='';addFiles(l)};
$('apply').onclick=apply;
$('load').ondragover=e=>{e.preventDefault()};$('load').ondrop=e=>{e.preventDefault();addFiles([...e.dataTransfer.files])};
$('reset').onclick=()=>{try{localStorage.removeItem('ip-data')}catch{}picked=[];cfgInfo=null;drawFiles();useData(IP_DATA);$('lmsg').textContent='';set({org:null,floor:null})};
function start(s){if(s?.st){Object.assign(st,s.st);manual=s.manual;$('memo').value=s.memo||''}draw()}
const hot=window.claude?.hot;hot?.snapshot?.(()=>({st,manual,memo:$('memo').value}));
hot?.ready?hot.ready(start):start(hot?.data);
// claude.ai 밖에서 파일로 열었을 때는 이 브라우저에만 저장한다
function localStore(){const K='ip-marks';let cb;const all=()=>JSON.parse(localStorage.getItem(K)||'{}'),put=o=>{localStorage.setItem(K,JSON.stringify(o));fire()},fire=()=>cb?.({docs:Object.entries(all()).map(([id,d])=>({id,data:()=>d}))});
 return{doc:p=>{const k=p.split('/')[1];return{get:async()=>({exists:k in all()}),set:async d=>put({...all(),[k]:d}),delete:async()=>{const o=all();delete o[k];put(o)}}},collection:()=>({onSnapshot:f=>{cb=f;fire()}})}}
const off=()=>{if(!ready)say('저장 기능을 쓸 수 없어 추천만 됩니다. 이미 사용 처리한 IP가 빠지지 않을 수 있습니다.')};
let attached=null,detach=null;
// 사용 처리 기록을 읽을 저장소를 바꾼다
function attach(store){if(store===attached)return;detach?.();attached=db=store;ready=false;marks={};recent=[];chosen=null;
 const t=setTimeout(off,10000);let live=true;
 const un=store.collection('marks').onSnapshot(q=>{if(!live||!ready&&q.metadata?.fromCache)return;const first=!ready;ready=true;clearTimeout(t);marks={};for(const d of q.docs)marks[d.id]=d.data();if(first)say('');draw()},()=>{if(!live)return;clearTimeout(t);ready=false;off();draw()});
 detach=()=>{live=false;clearTimeout(t);un?.()}}
if(CLOUD){const here=localStore();attach(here);
 // 로그인하지 않았거나 허용되지 않은 계정이면 예시 데이터와 이 기기의 기록만 쓴다
 const tell=x=>{const d=x.state==='in'&&x.data?x.data:IP_DATA,had=DATA;acct=x;useData(d);attach(d===IP_DATA?here:IpCloud.store);
  if(!net()||had.sample!==d.sample)Object.assign(st,{org:null,floor:null});manual=null;draw()};
 IpCloud.start(FIREBASE_CONFIG,tell).catch(()=>tell({state:'error'}));
 const run=async(b,f)=>{b.disabled=true;$('amsg').textContent='로그인하는 중입니다.';$('amsg').textContent=await f();b.disabled=false};
 $('google').onclick=e=>run(e.target,IpCloud.google);
 $('plogin').onsubmit=async e=>{e.preventDefault();await run($('pgo'),()=>IpCloud.password($('email').value.trim(),$('pw').value));$('pw').value=''};
 $('logout').onclick=()=>IpCloud.logout();
 $('push').onclick=async e=>{e.target.disabled=true;$('lmsg').textContent='올리는 중입니다.';let n=0;
  try{const d=localData();await IpCloud.saveData(d);const nets=new Set(Object.keys(d.bands));
   for(const m of Object.values(JSON.parse(localStorage.getItem('ip-marks')||'{}')))if(nets.has(m.ip.slice(0,m.ip.lastIndexOf('.')))&&await IpCloud.store.doc('marks/'+id(m.ip)).create(m))n++;
   $('lmsg').textContent=`이 기기의 데이터와 사용 처리 기록 ${n}개를 올렸습니다.`}
  catch(x){$('lmsg').textContent=x.message}
  e.target.disabled=false;draw()}}
else(async()=>{const t=setTimeout(off,10000);
 try{const s=window.claude?await window.claude.use?.('db'):localStore();clearTimeout(t);s?attach(s):off()}catch{clearTimeout(t);off()}})();
}
