// 폰과 컴퓨터가 같은 데이터를 쓰도록 Firebase에 로그인하고 동기화한다. firebase-config.js가 비어 있으면 쓰지 않는다.
const IpCloud=(()=>{
const SDK='./vendor/firebase/'; // Firebase JS SDK 13.5.1
const TEXT={'auth/popup-blocked':'브라우저가 로그인 창을 막았습니다. 팝업을 허용하거나, 홈 화면 앱이라면 Safari나 Chrome에서 주소를 열어 로그인해 주세요.','auth/popup-closed-by-user':'로그인 창이 닫혔습니다. 다시 눌러 주세요.','auth/cancelled-popup-request':'','auth/unauthorized-domain':'이 주소가 Firebase의 승인된 도메인에 없습니다.','auth/operation-not-allowed':'Firebase 콘솔에서 이 로그인 방법을 켜 주세요.','auth/network-request-failed':'인터넷 연결을 확인해 주세요.','auth/too-many-requests':'여러 번 틀려 잠시 막혔습니다. 조금 뒤에 다시 해 주세요.','auth/invalid-credential':'이메일이나 비밀번호가 맞지 않습니다.','auth/wrong-password':'이메일이나 비밀번호가 맞지 않습니다.','auth/user-not-found':'이메일이나 비밀번호가 맞지 않습니다.','auth/invalid-email':'이메일 주소를 확인해 주세요.'};
const why=e=>TEXT[e.code]??`로그인하지 못했습니다. (${e.code||e.message})`;
let cfg,A,F,auth,fs,stops=[];
// 이 기기에서 로그인한 적이 있는지. 로그인 창 준비(구글 스크립트)를 기다리지 않고 바로 불러오려고 적어 둔다
const KEY='ip-signed',signed=()=>{try{return!!localStorage.getItem(KEY)}catch{return false}},setSigned=v=>{try{v?localStorage.setItem(KEY,'1'):localStorage.removeItem(KEY)}catch{}};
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
 collection:p=>({onSnapshot:(ok,bad)=>F.onSnapshot(F.collection(fs,p),q=>ok({docs:q.docs.map(d=>({id:d.id,data:()=>d.data()})),metadata:q.metadata}),bad)})};
async function start(config,tell){cfg=config;
 const[app,a,f]=await Promise.all(['app','auth','firestore'].map(n=>import(`${SDK}firebase-${n}.js`)));A=a;F=f;
 const x=app.initializeApp(cfg);const quick=signed();
 // getAuth는 휴대폰에서 로그인 창을 미리 준비하느라, 그 스크립트가 늦으면 로그인 확인도 함께 늦어진다
 auth=quick?A.initializeAuth(x,{persistence:[A.indexedDBLocalPersistence,A.browserLocalPersistence]}):A.getAuth(x);fs=F.getFirestore(x);auth.languageCode='ko';
 if(cfg.emulator){A.connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});F.connectFirestoreEmulator(fs,'127.0.0.1',8085)}
 A.onAuthStateChanged(auth,u=>{stop();setSigned(u);if(!u){if(quick&&!signed())return location.reload();return tell({state:'out'})}const email=u.email||'';tell({state:'checking',email});
  stops.push(F.onSnapshot(F.doc(fs,'app/data'),s=>{if(!s.exists()&&s.metadata.fromCache)return;tell({state:'in',email,data:s.exists()?s.data():null})},
   e=>tell({state:e.code==='permission-denied'?'denied':'error',email})))})}
const login=async f=>{try{await f();return''}catch(e){return why(e)}};
const google=()=>login(()=>{const p=new A.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});return A.signInWithPopup(auth,p)});
const password=(e,p)=>login(()=>A.signInWithEmailAndPassword(auth,e,p));
const logout=()=>A.signOut(auth);
// 로그인하지 않은 요청이 막히는지 직접 물어본다. 막히지 않으면 실제 데이터를 올리지 않는다
async function locked(){const base=cfg.emulator?'http://127.0.0.1:8085':'https://firestore.googleapis.com';
 for(const p of['app/data','marks'])if((await fetch(`${base}/v1/projects/${cfg.projectId}/databases/(default)/documents/${p}?key=${cfg.apiKey}`,{cache:'no-store'})).status!==403)return false;return true}
// 앱이 뒤에 있는 동안 끊긴 연결은 저절로 알아채지 못하므로, 돌아오면 새로 연결해 최신 기록을 받는다
let renewing=false;
async function renew(){if(!fs||renewing)return;renewing=true;try{await F.disableNetwork(fs)}catch{}try{await F.enableNetwork(fs)}catch{}renewing=false}
// 새로 연결한 뒤 서버에서 기록을 한 번 읽어 최신인지 확인한다. 8초 안에 못 읽으면 실패로 본다
async function refresh(){await renew();await Promise.race([F.getDocsFromServer(F.collection(fs,'marks')),new Promise((_,no)=>setTimeout(()=>no(Error('timeout')),8000))])}
async function saveData(d){let ok=false;try{ok=await locked()}catch{throw Error('보안 규칙을 확인하지 못했습니다. 인터넷 연결을 확인하고 다시 해 주세요.')}
 if(!ok)throw Error('Firestore 보안 규칙이 열려 있어 올리지 않았습니다. firestore.rules를 콘솔에 먼저 게시해 주세요.');
 await store.doc('app/data').set({note:d.note||'',groups:d.groups,bands:d.bands,phones:d.phones||{},savedAt:F.serverTimestamp()})}
return{start,google,password,logout,saveData,store,signed,renew,refresh}})();
