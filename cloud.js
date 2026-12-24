// 폰과 컴퓨터가 같은 데이터를 쓰도록 Firebase에 로그인하고 동기화한다. firebase-config.js가 비어 있으면 쓰지 않는다.
const IpCloud=(()=>{
const SDK='./vendor/firebase/'; // Firebase JS SDK 13.5.1
const TEXT={'auth/popup-blocked':'브라우저가 로그인 창을 막았습니다. 팝업을 허용하거나, 홈 화면 앱이라면 Safari나 Chrome에서 주소를 열어 로그인해 주세요.','auth/popup-closed-by-user':'로그인 창이 닫혔습니다. 다시 눌러 주세요.','auth/cancelled-popup-request':'','auth/unauthorized-domain':'이 주소가 Firebase의 승인된 도메인에 없습니다.','auth/operation-not-allowed':'Firebase 콘솔에서 이 로그인 방법을 켜 주세요.','auth/network-request-failed':'인터넷 연결을 확인해 주세요.','auth/too-many-requests':'여러 번 틀려 잠시 막혔습니다. 조금 뒤에 다시 해 주세요.','auth/invalid-credential':'이메일이나 비밀번호가 맞지 않습니다.','auth/wrong-password':'이메일이나 비밀번호가 맞지 않습니다.','auth/user-not-found':'이메일이나 비밀번호가 맞지 않습니다.','auth/invalid-email':'이메일 주소를 확인해 주세요.'};
const why=e=>TEXT[e.code]??`로그인하지 못했습니다. (${e.code||e.message})`;
let cfg,A,F,auth,fs,stops=[];
// 이 기기에서 로그인한 적이 있는지. 로그인 창 준비(구글 스크립트)를 기다리지 않고 바로 불러오려고 적어 둔다
const KEY='ip-signed',signed=()=>{try{return!!localStorage.getItem(KEY)}catch{return false}},setSigned=v=>{try{v?localStorage.setItem(KEY,'1'):localStorage.removeItem(KEY)}catch{}};
const host=()=>cfg.emulator?'http://127.0.0.1:8085':'https://firestore.googleapis.com';
const stop=()=>{for(const f of stops.splice(0))f()};
// 쓰기는 모두 트랜잭션으로 한다. 오프라인이면 나중으로 미루지 않고 바로 실패하고, 두 기기가 같은 IP를 동시에 잡지 못한다
const tx=f=>F.runTransaction(fs,f);
const store={
 doc:p=>{const r=F.doc(fs,p);return{
  get:async()=>({exists:(await F.getDocFromServer(r)).exists()}),
  create:d=>tx(async t=>{if((await t.get(r)).exists())return false;t.set(r,d);return true}),
  set:d=>tx(async t=>{await t.get(r);t.set(r,d)}),
  delete:()=>tx(async t=>{await t.get(r);t.delete(r)})}},
 // 여러 문서를 한 번에: 하나라도 이미 있으면 아무것도 쓰지 않는다
 createAll:l=>tx(async t=>{const r=l.map(([k])=>F.doc(fs,'marks/'+k));for(const x of r)if((await t.get(x)).exists())return false;l.forEach(([,d],i)=>t.set(r[i],d));return true}),
 deleteAll:l=>tx(async t=>{const r=l.map(k=>F.doc(fs,'marks/'+k));for(const x of r)await t.get(x);r.forEach(x=>t.delete(x))}),
 collection:p=>({onSnapshot:(ok,bad)=>F.onSnapshot(F.collection(fs,p),{includeMetadataChanges:true},q=>ok({docs:q.docs.map(d=>({id:d.id,data:()=>d.data()})),metadata:q.metadata,same:!q.docChanges().length}),bad)})};
async function start(config,tell){cfg=config;
 const[app,a,f]=await Promise.all(['app','auth','firestore'].map(n=>import(`${SDK}firebase-${n}.js`)));A=a;F=f;
 const x=app.initializeApp(cfg);const quick=signed();
 // getAuth는 휴대폰에서 로그인 창을 미리 준비하느라, 그 스크립트가 늦으면 로그인 확인도 함께 늦어진다
 auth=quick?A.initializeAuth(x,{persistence:[A.indexedDBLocalPersistence,A.browserLocalPersistence]}):A.getAuth(x);
 // 아이폰은 열어 둔 채 조금씩 오는 응답을 모아 두었다가 늦게 넘기기도 해서, 소식마다 응답을 끝내는 방식을 쓴다
 fs=F.initializeFirestore(x,{experimentalForceLongPolling:true});auth.languageCode='ko';
 if(cfg.emulator){A.connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});F.connectFirestoreEmulator(fs,'127.0.0.1',8085)}
 A.onAuthStateChanged(auth,u=>{stop();setSigned(u);if(!u){if(quick&&!signed())return location.reload();return tell({state:'out'})}const email=u.email||'';tell({state:'checking',email});
  // 먼저 온 쪽을 보여 주고, 같은 내용이 다시 오면 넘어간다
  let on=true,heard=false,last;const got=(d,at)=>{if(on&&last!==at){last=at;tell({state:'in',email,data:d})}};stops.push(()=>on=false);
  (async()=>{for(const ms of WAITS){if(!on||heard)return;try{const r=await ask('app/data',ms);if(!heard)r?got(obj(r.fields),Date.parse(r.fields.savedAt?.timestampValue)||0):got(null,-1);return}catch{}}})();
  stops.push(F.onSnapshot(F.doc(fs,'app/data'),s=>{if(!s.exists()&&s.metadata.fromCache)return;heard=true;const d=s.exists()?s.data():null;got(d,d?d.savedAt?.toMillis?.()||0:-1)},
   e=>tell({state:e.code==='permission-denied'?'denied':'error',email})))})}
const login=async f=>{try{await f();return''}catch(e){return why(e)}};
const google=()=>login(()=>{const p=new A.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});return A.signInWithPopup(auth,p)});
const password=(e,p)=>login(()=>A.signInWithEmailAndPassword(auth,e,p));
const logout=()=>A.signOut(auth);
// 로그인하지 않은 요청이 막히는지 직접 물어본다. 막히지 않으면 실제 데이터를 올리지 않는다
async function locked(){const base=host();
 for(const p of['app/data','marks'])if((await fetch(`${base}/v1/projects/${cfg.projectId}/databases/(default)/documents/${p}?key=${cfg.apiKey}`,{cache:'no-store'})).status!==403)return false;return true}
// 앱이 뒤에 있는 동안 끊긴 연결은 저절로 알아채지 못하므로, 돌아오면 새로 연결해 최신 기록을 받는다
let renewing=false;
async function renew(){if(!fs||renewing)return;renewing=true;try{await F.disableNetwork(fs)}catch{}try{await F.enableNetwork(fs)}catch{}renewing=false}
const WAITS=[3000,5000,8000]; // 멈춘 연결은 일찍 버리고 새로 묻되, 느린 인터넷이면 점점 더 기다린다
// 실시간 연결을 기다리지 않고 서버에 한 번 직접 물어본다. 문서가 없으면 null
const val=v=>'mapValue'in v?obj(v.mapValue.fields):'arrayValue'in v?(v.arrayValue.values||[]).map(val):'integerValue'in v?+v.integerValue:Object.values(v)[0],obj=f=>Object.fromEntries(Object.entries(f||{}).map(([k,v])=>[k,val(v)]));
async function ask(path,ms){const stop=new AbortController,t=setTimeout(()=>stop.abort(),ms);
 try{const r=await fetch(`${host()}/v1/projects/${cfg.projectId}/databases/(default)/documents/${path}`,{cache:'no-store',signal:stop.signal,headers:{authorization:'Bearer '+await auth.currentUser.getIdToken()}});
  if(r.status===404)return null;if(!r.ok)throw Error('http '+r.status);return await r.json()}finally{clearTimeout(t)}}
async function loadMarks(ms){const o={};let next='';do{const r=await ask('marks?pageSize=300'+(next&&'&pageToken='+encodeURIComponent(next)),ms);for(const d of r?.documents||[])o[d.name.split('/').pop()]=obj(d.fields);next=r?.nextPageToken||''}while(next);return o}
async function saveData(d){let ok=false;try{ok=await locked()}catch{throw Error('보안 규칙을 확인하지 못했습니다. 인터넷 연결을 확인하고 다시 해 주세요.')}
 if(!ok)throw Error('Firestore 보안 규칙이 열려 있어 올리지 않았습니다. firestore.rules를 콘솔에 먼저 게시해 주세요.');
 await store.doc('app/data').set({note:d.note||'',groups:d.groups,bands:d.bands,phones:d.phones||{},savedAt:F.serverTimestamp()})}
return{start,google,password,logout,saveData,store,signed,renew,loadMarks,WAITS}})();
