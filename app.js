const APP_VERSION='dff48451';
// 브라우저가 예전 index.html을 갖고 있으면 새로 받아 한 번만 다시 연다
const stale=!window.claude&&document.documentElement.dataset.v!==APP_VERSION;
if(stale){let again=false;try{again=sessionStorage.getItem('ip-reload')!==APP_VERSION;sessionStorage.setItem('ip-reload',APP_VERSION)}catch{}
 if(again)fetch(location.href,{cache:'reload'}).catch(()=>{}).then(()=>location.reload())}
{
const $=i=>document.getElementById(i);
const nums=s=>new Set(s.split(' ').filter(Boolean).flatMap(p=>{const[a,b=a]=p.split('-').map(Number);return Array.from({length:b-a+1},(_,i)=>a+i)}));
// DATA 형식은 data.js 참고. 번호 묶음은 "31-40 45" 같은 문자열이다
let DATA,BANDS,FLOORS,TELS; // TELS: 소속별 전화번호 범위와 사용 중인 번호
function useData(d){DATA=d;FLOORS=d.groups;BANDS={};
 for(const n of new Set(Object.values(FLOORS).flatMap(f=>Object.values(f)))){const b=BANDS[n]={};for(const k of['used','no','ex','block'])b[k]=nums(d.bands[n]?.[k]||'');b.first=b.used.size?Math.min(...b.used):1;b.last=b.used.size?Math.max(...b.used):0}
 TELS={};for(const[o,p]of Object.entries(d.phones||{})){const[lo,hi]=p.range.split('-').map(Number);TELS[o]={lo,hi,prefix:p.prefix,used:nums(p.used)}}}
useData(window.IP_DATA);
const CLOUD=!window.claude&&!!window.FIREBASE_CONFIG&&!!IP_DATA.sample;
let acct={state:'checking'}; // 로그인 상태: checking, out, in, denied, error
const localData=()=>{try{return JSON.parse(localStorage.getItem('ip-data'))}catch{return null}};
if(IP_DATA.sample&&!CLOUD){const d=localData();if(d)useData(d)}
const NAME={used:'사용 중',no:'사용 중 (전화 상태 NO)',ex:'사용 중 (비고 "제외")',block:'서버 또는 사용금지',low:'비워 두는 앞번호',free:'비어 있음',rec:'추천'};
let st={org:null,floor:null,n:'1',mode:'gap',useno:false,what:'both'},manual=null,manualTel=null,marks={},db=null,ready=false,busy=false,recent=[],chosen=null; // recent: 방금 사용 처리한 기록의 id, chosen: 번호판에서 누른, 취소할 수 있는 기록의 id
try{Object.assign(st,JSON.parse(localStorage.getItem('ip-pick')||'{}'))}catch{}
const net=()=>FLOORS[st.org]?.[st.floor];
const id=ip=>ip.replaceAll('.','-');
function kind(nw,i){const b=BANDS[nw];
 if(marks[id(nw+'.'+i)])return'used';
 if(b.block.has(i))return'block';
 if(b.ex.has(i))return'ex';
 if(b.no.has(i))return st.useno?'free':'no';
 if(b.used.has(i))return'used';
 return i<b.first?'low':'free'}
function recommend(nw){const o=[],b=BANDS[nw];
 const last=Math.max(b.last,...Object.values(marks).filter(m=>m.ip.startsWith(nw+'.')).map(m=>+m.ip.split('.')[3]));
 for(let i=st.mode==='end'?last+1:b.first;i<255&&o.length<+st.n;i++)if(kind(nw,i)==='free')o.push(i);
 return o}
// 추천할 것: both(IP와 전화번호), ip, tel. 전화번호 자료가 없으면 IP만
const what=()=>TELS[st.org]?st.what:'ip';
const fullTel=(org,t)=>t?(TELS[org]?.prefix?TELS[org].prefix+'-':'')+t:'';
// 층과 상관없이 소속 범위 안의 빈 전화번호를 작은 번호부터
function freeTels(){const t=TELS[st.org],o=[];if(!t||!net())return o;const used=new Set(t.used);for(const m of Object.values(marks))if(m.tel)used.add(+m.tel);
 for(let n=t.lo;n<=t.hi;n++)if(!used.has(n))o.push(n);return o}
// 지금 추천하는 짝 목록 [{ip,tel}]
function current(tels=freeTels()){const nw=net();if(!nw)return[];const w=what();if(manual&&kind(nw,manual)!=='free')manual=null;if(manualTel&&!tels.includes(manualTel))manualTel=null;
 const one=manual||manualTel,ips=w==='tel'?[]:(manual?[manual]:recommend(nw)).map(i=>nw+'.'+i),ts=w==='ip'?[]:manualTel?[manualTel]:tels;
 const n=Math.min(one?1:+st.n,w==='tel'?1e3:ips.length,w==='ip'?1e3:ts.length);
 return Array.from({length:n},(_,i)=>({ip:ips[i]||'',tel:ts[i]?String(ts[i]):''}))}
// 기록 하나는 IP 문서(없으면 전화번호 문서)에 두고, 짝이 된 전화번호는 다른 기기가 못 잡도록 잠금 문서를 하나 더 만든다
const rid=m=>m.ip?id(m.ip):'tel-'+m.tel;
const label=m=>[m.ip,fullTel(m.org,m.tel)].filter(Boolean).join(' / ');
async function createMark(m,to=db){const l=[[rid(m),m]];if(m.ip&&m.tel)l.push(['tel-'+m.tel,{ip:'',tel:m.tel,org:m.org,floor:m.floor,lock:rid(m)}]);
 if(to.createAll)return to.createAll(l);for(const[k]of l)if((await to.doc('marks/'+k).get()).exists)return false;for(const[k,d]of l)await to.doc('marks/'+k).set(d);return true}
async function deleteMark(m){const l=m.ip&&m.tel?['tel-'+m.tel,rid(m)]:[rid(m)];if(db.deleteAll)return db.deleteAll(l);for(const k of l)await db.doc('marks/'+k).delete()}
const btn=(t,on,f)=>{const b=document.createElement('button');b.textContent=t;b.setAttribute('aria-pressed',on);b.onclick=f;return b};
const say=t=>$('msg').textContent=t;
function save(){try{localStorage.setItem('ip-pick',JSON.stringify(st))}catch{}}
// 취소할 대상: 번호판에서 누른 기록이 먼저, 없으면 방금 처리한 기록
const undoable=()=>(chosen?[chosen]:recent).map(k=>marks[k]).filter(m=>m&&!m.done&&FLOORS[m.org]?.[m.floor]===net());
async function release(rows){if(busy)return;busy=true;draw();let done=0;
 try{for(const m of rows){await deleteMark(m);done++}say((rows.length>1?done+'개의':label(rows[0]))+' 사용 처리를 취소했습니다. 다시 추천에 나옵니다.')}
 catch{say(`${rows.length}개 중 ${done}개만 취소했습니다. 다시 눌러 주세요.`)}
 busy=false;chosen=null;draw();pullMarks()}
// 빈 전화번호를 한 쪽에 50개씩 옆으로 늘어놓는다. 보이는 쪽은 telPage, 쪽마다 [첫 번호, 끝 번호]는 telPages
const PAGE=50;let telPage=0,telPages=[],telOrg=null;
function drawTels(tels,rec){if(telOrg!==st.org){telOrg=st.org;telPage=0}
 const ps=[];for(let i=0;i<tels.length;i+=PAGE)ps.push(tels.slice(i,i+PAGE));telPages=ps.map(p=>[p[0],p[p.length-1]]);
 $('tels').replaceChildren(...ps.map(p=>{const g=document.createElement('div');g.append(...p.map(n=>{const c=btn(n,rec.has(String(n)),()=>{manualTel=n;chosen=null;say('');draw();$('cap').scrollIntoView({block:'start'})});c.ariaLabel=fullTel(st.org,n)+' 고르기';return c}));return g}));goTel(telPage)}
function telNav(){const n=telPages.length,p=telPages[telPage];$('telnav').hidden=!n;$('prev').disabled=!telPage;$('next').disabled=telPage>=n-1;$('range').textContent=p?`${p[0]}~${p[1]}`:'';$('page').textContent=`${telPage+1} / ${n}쪽`;
 [...$('tels').children].forEach((g,i)=>g.inert=i!==telPage)}
function goTel(i){telPage=Math.max(0,Math.min(i,telPages.length-1));telNav();const t=$('tels');t.scrollLeft=telPage*t.clientWidth}
function set(o){Object.assign(st,o);manual=manualTel=chosen=null;save();say('');draw()}
// 지금 데이터의 대역과 번호 범위에 속한 사용 처리 기록을 소속, 층, 번호 순으로
function sortRows(rows){const os=Object.keys(FLOORS),num=ip=>+ip.split('.')[3];
 return rows.filter(m=>!m.lock&&(m.ip?BANDS[m.ip.slice(0,m.ip.lastIndexOf('.'))]:TELS[m.org]&&+m.tel>=TELS[m.org].lo&&+m.tel<=TELS[m.org].hi)).sort((a,b)=>os.indexOf(a.org)-os.indexOf(b.org)||a.floor-b.floor||!a.ip-!b.ip||(a.ip?num(a.ip)-num(b.ip):a.tel-b.tel))}
const noun=rows=>rows.some(m=>m.tel)?rows.some(m=>m.ip)?'IP와 전화번호':'전화번호':'IP';
const usedRows=()=>sortRows(Object.values(marks).filter(m=>!m.done)); // 아직 PDF로 꺼내지 않은 것
function drawUsed(){drawDone();const rows=usedRows();$('uh').textContent=`사용 처리된 ${noun(rows)} ${rows.length}개`;$('none').hidden=!!rows.length;$('none').textContent=ready?'아직 없습니다. "사용 처리"를 누르면 여기에 모입니다.':'불러오는 중입니다.';$('pdf').disabled=making;
 $('mine').replaceChildren(...rows.map(m=>{const l=document.createElement('li');const w=document.createElement('div'),h=document.createElement('b'),s=document.createElement('small');for(const t of[m.ip,fullTel(m.org,m.tel)])if(t){const x=document.createElement('span');x.textContent=t;h.append(x)}s.textContent=[`${m.org} ${m.floor}층`,m.date,m.memo].filter(Boolean).join(', ');w.append(h,s);l.append(w);
  const b=btn('사용 취소',false,async()=>{await release([m]);$('pmsg').textContent=$('msg').textContent});b.removeAttribute('aria-pressed');b.disabled=busy||making;b.ariaLabel=label(m)+' 사용 취소';l.append(b);return l}))}
let making=false;
const stamp=(d=new Date())=>{const p=x=>String(x).padStart(2,'0');return`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`};
const pnote=t=>$('pmsg').textContent=t;
// 지난 PDF 기록: done(꺼낸 시각)이 같은 것끼리. done은 PDF로 꺼냈다는 표시일 뿐이고, 사용 처리한 번호는 꺼내기 전에도 사용 중이다
function drawDone(){const g=new Map();for(const m of sortRows(Object.values(marks).filter(m=>m.done))){if(!g.has(m.done))g.set(m.done,[]);g.get(m.done).push(m)}
 const n=[...g.values()].reduce((a,r)=>a+r.length,0);$('dbox').hidden=!n;$('dh').textContent=`지난 PDF 기록 ${n}개`;
 $('done').replaceChildren(...[...g].sort((a,b)=>a[0]<b[0]?1:-1).map(([t,rows])=>{const l=document.createElement('li'),s=document.createElement('span'),d=document.createElement('div');d.className='row';
  s.textContent=`${t.slice(0,16)}, ${rows.length}개: ${rows.map(label).join(', ')}`;
  for(const[x,f]of[['PDF 다시 꺼내기',()=>exportPdf(rows,t)],['목록으로 되돌리기',()=>setDone(rows,null)]]){const b=btn(x,false,f);b.removeAttribute('aria-pressed');b.disabled=making||!ready;d.append(b)}
  l.append(s,d);return l}))}
async function exportPdf(rows,t){making=true;drawUsed();pnote('PDF를 만드는 중입니다.');let ok=false;
 try{ok=await IpPdf.save(await IpPdf.make(rows.map(m=>({...m,tel:fullTel(m.org,m.tel)})),t.slice(0,10),noun(rows)),`사용처리된_IP_${t.slice(0,10)}.pdf`);pnote(ok?'PDF를 내보냈습니다.':'PDF 저장을 취소했습니다. 바뀐 것은 없습니다.')}
 catch(x){pnote((x.shown?x.message:'PDF를 저장하지 못했습니다. 잠시 뒤 다시 눌러 주세요.')+' 바뀐 것은 없습니다.');console.error(x)}
 making=false;drawUsed();return ok}
// t가 있으면 지난 PDF 기록으로 옮기고, 없으면 사용 처리된 목록으로 되돌린다
async function setDone(rows,t){making=true;drawUsed();let n=0;
 try{for(const m of rows){const ref=db.doc('marks/'+rid(m));if((await ref.get()).exists){const{done,...o}=m;await ref.set(t?{...o,done:t}:o)}n++}
  pnote(t?`PDF를 내보냈습니다. ${n}개는 아래 "지난 PDF 기록"으로 옮겼습니다.`:`${n}개를 사용 처리된 목록으로 되돌렸습니다.`)}
 catch{pnote(`${rows.length}개 중 ${n}개만 옮겼습니다. `+(t?'남은 것은 PDF 버튼을 다시 눌러 주세요.':'다시 눌러 주세요.'))}
 making=false;draw();pullMarks()}
// 확인 창. yes가 없으면 알리기만 한다
let onYes=null;
function ask(title,text,yes,f){$('askt').textContent=title;$('askp').textContent=text;onYes=f;$('yes').hidden=!yes;$('yes').textContent=yes||'';$('no').textContent=yes?'아니요':'확인';$('ask').showModal()}
$('no').onclick=()=>$('ask').close();
$('yes').onclick=()=>{$('ask').close();onYes()};
$('pdf').onclick=async()=>{const rows=ready?usedRows():[],t=stamp();if(rows.length){if(await exportPdf(rows,t))await setDone(rows,t);return}
 // 꺼낼 것이 없을 때도 이유를 창으로 알려 준다
 if(!ready)ask('저장된 목록을 아직 불러오지 못했습니다.','잠시 뒤 다시 누르거나 새로고침해 주세요.');
 else ask('PDF로 꺼낼 기록이 없습니다.','소속과 층을 고르고 추천을 받은 뒤 "사용 처리"를 먼저 눌러 주세요.'+(Object.values(marks).some(m=>m.done)?' 전에 꺼낸 목록은 아래 "지난 PDF 기록"에서 다시 꺼낼 수 있습니다.':''))};
// 로그인한 기기에서 아직 못 불러왔으면 예시 데이터 대신 불러오는 중이라고 알린다
const waiting=()=>CLOUD&&IpCloud.signed()&&(acct.state==='checking'||acct.state==='error'||acct.state==='in'&&!!acct.data&&!ready);
let opened=false; // 올린 데이터가 없으면 설정 칸을 한 번 펼쳐 준다
function drawAcct(){document.body.classList.toggle('wait',waiting());$('retry').hidden=!waiting()||acct.state!=='error';const s=acct.state,inn=s==='in'||s==='denied'||s==='error'&&!!acct.email;$('acct').hidden=false;(s==='in'&&!waiting()?$('setin'):$('top')).append($('acct'));if(s==='in'&&!acct.data&&!opened){opened=true;$('setbox').open=true}
 $('who').textContent={checking:'로그인 상태를 확인하는 중입니다.',out:'지금은 가짜 예시 데이터입니다. 로그인하면 함께 쓰는 데이터를 볼 수 있습니다.',in:`${acct.email} 계정으로 로그인했습니다.`,denied:`${acct.email} 계정은 허용되지 않았습니다. 가짜 예시 데이터만 보입니다.`,error:'서버에 연결하지 못했습니다. 인터넷을 확인하고 새로고침해 주세요. 가짜 예시 데이터만 보입니다.'}[s];
 if(waiting())$('who').textContent=s==='error'?'서버에 연결하지 못했습니다. 인터넷을 확인하고 다시 시도해 주세요.':'저장된 내용을 불러오는 중입니다.';
 $('login').hidden=s!=='out';$('pwbox').hidden=!window.FIREBASE_PASSWORD_LOGIN;$('logout').hidden=!inn;if(s!=='out')$('amsg').textContent='';
 $('where').textContent='파일은 이 브라우저에서 읽고, 뽑아낸 IP와 전화번호만 함께 쓰는 저장소에 올립니다.';$('push').hidden=!DATA.sample||!localData()}
function draw(){
 drawUsed();
 if(document.activeElement!==$('n'))$('n').value=st.n;$('minus').disabled=+st.n<=1;$('plus').disabled=+st.n>=100;
 $('orgs').replaceChildren(...Object.keys(FLOORS).map(o=>btn(o,o===st.org,()=>set({org:o,floor:null}))));
 $('floors').replaceChildren(...Object.keys(FLOORS[st.org]||{}).map(f=>btn(f+'층',f===String(st.floor),()=>set({floor:f}))));
 $('need').hidden=!!st.floor;$('need').textContent=st.org?'층을 고르면 바로 추천합니다.':'소속을 먼저 골라 주세요.';
 $('load').hidden=!IP_DATA.sample||CLOUD&&acct.state!=='in';$('src').textContent=DATA.sample?'지금은 가짜 예시 데이터입니다.':CLOUD?'함께 쓰는 데이터를 보고 있습니다.':'불러온 데이터를 쓰고 있습니다.';$('reset').hidden=!!DATA.sample||CLOUD;if(CLOUD)drawAcct();$('note').textContent=DATA.note||'';$('telnote').hidden=!IP_DATA.sample||!!DATA.sample||Object.keys(TELS).length>0;
 $('what').hidden=!Object.keys(TELS).length;$('what').value=st.what;$('setbox').hidden=$('load').hidden;
 const nw=net();$('out').hidden=$('pickbox').hidden=!nw;if(!nw)return;
 const b=BANDS[nw],tels=freeTels(),items=current(tels),w=what(),rec=new Set(items.map(x=>x.ip)),one=manual||manualTel,name={both:'IP와 전화번호',ip:'IP',tel:'전화번호'}[w];
 const same=Object.keys(FLOORS[st.org]).filter(f=>FLOORS[st.org][f]===nw),share=same.length>1?` (${same.map(f=>f+'층').join(', ')}이 함께 쓰는 대역)`:'';
 $('cap').textContent=`${st.org} ${st.floor}층 ${one?'직접 고른 '+name:'추천 '+name+' '+items.length+'개'}${share}`;
 const e=$('ip');e.className=!items.length?'none':items.length>1?'many':'';
 e.replaceChildren(...(items.length?items:[{ip:`조건에 맞는 빈 ${name}가 없습니다. 추천 순서나 추천할 것을 바꿔 보세요.`}]).map(x=>{const d=document.createElement('div');for(const[k,t]of[['ip',x.ip],['tel',fullTel(st.org,x.tel)]])if(t){const s=document.createElement('span');s.className=k;s.dataset.l=k==='ip'?'IP':'전화번호';s.textContent=t;d.append(s)}return d}));
 $('copy').disabled=!items.length;$('take').disabled=!items.length||!ready||busy;$('back').hidden=!one;
 const un=undoable();$('undo').hidden=!un.length;$('undo').disabled=busy||!ready;$('undo').textContent=chosen&&un.length?`${label(un[0])} 사용 취소`:`방금 처리한 ${un.length}개 취소`;
 if(!one&&items.length&&items.length<+st.n)say(`${st.n}개를 요청했지만 ${items.length}개까지만 추천할 수 있습니다.`);
 
 $('mode').value=st.mode;$('useno').checked=st.useno;
 $('lno').hidden=!b.no.size;$('lno').lastChild.textContent=`상태가 NO인 전화 IP ${b.no.size}개도 추천`;
 const seen=new Set(),cells=[];let free=0;
 for(let i=1;i<255;i++){let k=kind(nw,i);if(k==='free')free++;const base=k;if(rec.has(nw+'.'+i))k='rec';seen.add(k);
  const c=document.createElement('button');c.textContent=i;c.className=k==='ex'?'no':k;c.title=c.ariaLabel=`${nw}.${i} ${NAME[k]}`;
  c.onclick=()=>{const mk=marks[id(nw+'.'+i)];chosen=mk&&!mk.done?rid(mk):null;if(base==='free'){manual=i;say('')}else say([`${nw}.${i}: ${NAME[base]}`,fullTel(mk?.org,mk?.tel),mk?.memo].filter(Boolean).join(', '));draw();if(innerWidth<900||scrollY>300)$('cap').scrollIntoView({block:'start'})};cells.push(c)}
 $('map').replaceChildren(...cells);$('ipbox').hidden=w==='tel';
 $('telbox').hidden=w==='ip';$('th').textContent=`${st.org} 빈 전화번호 ${tels.length}개`;drawTels(w==='ip'?[]:tels,new Set(items.map(x=>x.tel)));
 $('mt').textContent=`${nw}.x 번호판, 추천 가능한 빈 번호 ${free}개`;
 $('keys').replaceChildren(...['rec','free','used','no','ex','block','low'].filter(k=>seen.has(k)).map(k=>{const s=document.createElement('span'),q=document.createElement('i');q.className='k '+(k==='ex'?'no':k);s.append(q,NAME[k]);return s}));
}
const count=v=>Math.min(100,Math.max(1,Math.round(+v)||1));
$('n').oninput=e=>{if(e.target.value)set({n:count(e.target.value)})};$('n').onchange=e=>{e.target.value=st.n};$('n').onfocus=e=>e.target.select();
$('minus').onclick=()=>set({n:count(+st.n-1)});$('plus').onclick=()=>set({n:count(+st.n+1)});$('mode').onchange=e=>set({mode:e.target.value});
$('useno').onchange=e=>set({useno:e.target.checked});$('what').onchange=e=>set({what:e.target.value});
$('undo').onclick=()=>release(undoable());
$('prev').onclick=()=>goTel(telPage-1);$('next').onclick=()=>goTel(telPage+1);
$('tels').onscroll=()=>{const t=$('tels'),i=Math.round(t.scrollLeft/t.clientWidth);if(t.clientWidth&&i!==telPage&&telPages[i]){telPage=i;telNav()}};
new ResizeObserver(()=>goTel(telPage)).observe($('tels'));
$('back').onclick=()=>{manual=manualTel=null;say('');draw()};
$('copy').onclick=async()=>{const t=current().map(x=>[x.ip,fullTel(st.org,x.tel)].filter(Boolean).join('\t')).join('\n');try{await navigator.clipboard.writeText(t);say('복사했습니다.')}catch{say('복사가 막혀 있습니다. 번호를 눌러 선택한 뒤 직접 복사해 주세요.')}};
// 창에 보여 준 번호를 그대로 처리한다. 창이 떠 있는 동안 추천이 바뀌어도 다른 번호로 바뀌지 않는다
$('take').onclick=()=>{const items=current(),org=st.org,floor=String(st.floor),l=items.map(x=>label({...x,org}));
 ask(`${noun(items)} ${items.length}개를 사용 중으로 변경할까요?`,[`${org} ${floor}층`,...l.slice(0,5),...(l.length>5?[`외 ${l.length-5}개`]:[])].join('\n'),'네, 변경하기',()=>take(items,org,floor))};
async function take(items,org,floor){const d=new Date(),memo=$('memo').value.trim();busy=true;chosen=null;recent=[];draw();let done=0,taken=[];
 try{for(const x of items){const m={ip:x.ip,org,floor,memo,date:stamp(d).slice(0,10)};if(x.tel)m.tel=x.tel;
  if(!await createMark(m)){taken.push(label(m));continue}done++;recent.push(rid(m))}
  $('memo').value='';manual=manualTel=null;say(`${done}개를 사용 중으로 바꿨습니다. 다음 빈 번호를 추천합니다.`+(taken.length?` 다른 기기에서 이미 사용 처리한 번호: ${taken.join(', ')}`:''))}
 catch{say(`저장하지 못했습니다. ${done}개만 사용 중으로 바꿨습니다. 다시 눌러 주세요.`)}
 busy=false;draw();pullMarks()}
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
  set({org:null,floor:null});$('lmsg').textContent=`불러왔습니다. 엑셀 ${excels().length}개에서 사용 중인 IP ${Object.values(BANDS).reduce((a,b)=>a+b.used.size,0)}개`+(Object.keys(TELS).length?`와 전화번호 ${Object.values(TELS).reduce((a,t)=>a+t.used.size,0)}개`:'')+'를 찾았습니다.'+(kept?'':' 저장 공간을 쓸 수 없어 새로고침하면 사라집니다.')}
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
let heard=0,pullMarks=async()=>true; // heard: 실시간으로 기록을 받은 횟수, pullMarks: 함께 쓰는 기록을 직접 받아 오기
let lost=()=>{}; // 함께 쓰는 저장소의 기록 읽기가 끊겼을 때 할 일
function attach(store){if(store===attached)return;detach?.();attached=db=store;ready=false;marks={};recent=[];chosen=null;
 const t=setTimeout(off,10000);let live=true,synced=false; // synced: 이 연결로 서버의 기록을 한 번이라도 받았는지
 const un=store.collection('marks').onSnapshot(q=>{if(!live||!synced&&q.metadata?.fromCache||synced&&q.same)return;const first=!ready;synced=ready=true;heard++;clearTimeout(t);marks={};for(const d of q.docs)marks[d.id]=d.data();if(first)say('');draw()},()=>{if(!live)return;clearTimeout(t);ready=false;off();draw();lost(store)});
 detach=()=>{live=false;clearTimeout(t);un?.()}}
if(CLOUD){const here=localStore();attach(here);
 // 로그인하지 않았거나 허용되지 않은 계정이면 예시 데이터와 이 기기의 기록만 쓴다
 // 15초 안에 못 불러오면 두 번까지 저절로 다시 열고, 그래도 안 되면 다시 시도 버튼을 보여 준다
 let slow;const tries=n=>{try{if(n===undefined)return+sessionStorage.getItem('ip-tries')||0;sessionStorage.setItem('ip-tries',n)}catch{return 2}};
 const watch=()=>{clearTimeout(slow);if(!waiting()){if(acct.state==='in')tries(0);return}
  slow=setTimeout(()=>{if(!waiting())return;const n=tries();if(n<2&&navigator.onLine){tries(n+1);location.reload()}else if(acct.state!=='error'){acct={...acct,state:'error'};draw()}},acct.state==='error'?3000:15000)};
 $('retry').onclick=()=>{tries(0);location.reload()};
 const back=()=>{if(document.hidden||busy||making)return;if(acct.state==='error'&&waiting())return location.reload();if(acct.state==='out'||Date.now()-came<500)return;came=Date.now();catchUp()};
 // 화면을 보고 있는 동안에는 받을 때까지 다시 시도한다
 const LATE='최신 기록을 불러오지 못했습니다. 다시 시도하는 중입니다.';
 const catchUp=async(n=6,fresh)=>{if(!fresh)IpCloud.renew();const ok=await pullMarks();if(ok){if($('pmsg').textContent===LATE)pnote('');return}
  if(document.hidden||acct.state!=='in'||db!==IpCloud.store)return;pnote(n>1?LATE:'최신 기록을 불러오지 못했습니다. 인터넷을 확인하고 앱을 다시 열어 주세요.');if(n>1)catchUp(n-1)};
 let came=0;document.addEventListener('visibilitychange',back);for(const e of['online','focus'])addEventListener(e,back);addEventListener('pageshow',e=>{if(e.persisted)back()});
 // 소속과 층만 보이고 기록이 빠져 있지 않도록 서버에서 직접 받는다. 그사이 실시간으로 온 것이 있으면 그쪽이 새것이다
 let turn=0;pullMarks=async(waits=IpCloud.WAITS)=>{const me=++turn;
  for(const ms of waits){if(acct.state!=='in'||db!==IpCloud.store)return false;const h=heard;
   try{const m=await IpCloud.loadMarks(ms);if(me!==turn)return true;if(db!==IpCloud.store)return false;if(h===heard){marks=m;if(!ready){ready=true;say('')}draw()}watch();return true}
   catch{if(me!==turn)return true;await new Promise(f=>setTimeout(f,300))}}
  return false};
 const tell=x=>{const d=x.state==='in'&&x.data?x.data:IP_DATA,had=DATA;acct=x;useData(d);const was=db;attach(d===IP_DATA?here:IpCloud.store);if(db!==was&&db===IpCloud.store)catchUp(6,true);
  if(!net()||had.sample!==d.sample)Object.assign(st,{org:null,floor:null});manual=manualTel=null;draw();watch()};
 lost=s=>{if(s===IpCloud.store)tell({...acct,data:null,state:'error'})};
 watch();IpCloud.start(FIREBASE_CONFIG,tell).catch(()=>tell({state:'error'}));
 const run=async(b,f)=>{b.disabled=true;$('amsg').textContent='로그인하는 중입니다.';$('amsg').textContent=await f();b.disabled=false};
 $('google').onclick=e=>run(e.target,IpCloud.google);
 $('plogin').onsubmit=async e=>{e.preventDefault();await run($('pgo'),()=>IpCloud.password($('email').value.trim(),$('pw').value));$('pw').value=''};
 $('logout').onclick=()=>IpCloud.logout();
 $('push').onclick=async e=>{e.target.disabled=true;$('lmsg').textContent='올리는 중입니다.';let n=0;
  try{const d=localData();await IpCloud.saveData(d);const nets=new Set(Object.keys(d.bands));
   for(const m of Object.values(JSON.parse(localStorage.getItem('ip-marks')||'{}')))if(!m.lock&&(m.ip?nets.has(m.ip.slice(0,m.ip.lastIndexOf('.'))):d.phones?.[m.org])&&await createMark(m,IpCloud.store))n++;
   $('lmsg').textContent=`이 기기의 데이터와 사용 처리 기록 ${n}개를 올렸습니다.`}
  catch(x){$('lmsg').textContent=x.message}
  e.target.disabled=false;draw()}}
else(async()=>{const t=setTimeout(off,10000);
 try{const s=window.claude?await window.claude.use?.('db'):localStore();clearTimeout(t);s?attach(s):off()}catch{clearTimeout(t);off()}})();
// 새 버전이 올라와 있으면 다시 연다. 홈 화면 앱은 닫지 않고 돌아오면 예전 화면이 그대로 남기 때문이다
const update=async()=>{try{const h=await(await fetch(location.pathname,{cache:'no-store'})).text(),v=/data-v="(\w+)"/.exec(h)?.[1];
  if(!v||v===APP_VERSION||sessionStorage.getItem('ip-reload')===v||busy||$('memo').value||$('ask').open||$('setbox').open)return;
  sessionStorage.setItem('ip-reload',v);location.reload()}catch{}};
if(!window.claude&&!stale){update();document.addEventListener('visibilitychange',()=>{if(!document.hidden&&(!CLOUD||acct.state==='in'))update()})}
// 당겨서 새로고침. 홈 화면 앱에서만 쓴다. 브라우저 탭에는 원래 있는 기능이라 겹치지 않게 한다
if(!window.claude&&(navigator.standalone||matchMedia('(display-mode: standalone)').matches)){
 const box=$('pull'),FULL=60;let from=null,h=0,loading=false;
 const show=(px,t)=>{h=px;box.style.height=px+'px';if(t!==undefined)box.textContent=t};
 const reload=async()=>{loading=true;box.classList.add('ease');show(FULL,'불러오는 중입니다.');
  if(!CLOUD||acct.state!=='in')return location.reload();
  let t='최신 내용입니다.';try{await IpCloud.renew();if(!await pullMarks([3000,5000]))throw 0;update()}catch{t='불러오지 못했습니다. 인터넷을 확인해 주세요.'}
  show(FULL,t);setTimeout(()=>{show(0);loading=false},t.length>12?2500:900)};
 document.documentElement.classList.add('app');
 addEventListener('touchstart',e=>{from=scrollY<=0&&e.touches.length===1&&!loading&&!busy&&!making&&!$('ask').open?e.touches[0]:null;box.classList.remove('ease')},{passive:true});
 addEventListener('touchmove',e=>{if(!from)return;const p=e.touches[0],x=p.clientX-from.clientX,y=p.clientY-from.clientY;
  // 처음 움직인 방향이 위나 옆이면 보통 스크롤이다
  if(!h&&(y<=0||Math.abs(x)>y)||e.touches.length>1){from=null;box.classList.add('ease');show(0);return}
  if(e.cancelable)e.preventDefault();const d=Math.min(90,Math.max(1,y*.5));show(d,d>=FULL?'놓으면 새로고침':'당겨서 새로고침')},{passive:false});
 const end=go=>{if(!from)return;from=null;box.classList.add('ease');if(go&&h>=FULL)reload();else show(0)};
 addEventListener('touchend',()=>end(true));addEventListener('touchcancel',()=>end(false))}
}
