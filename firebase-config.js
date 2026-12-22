// Firebase 연결 설정. null이면 이 기기에만 저장한다.
// 이 값은 공개돼도 되는 주소 정보다. 데이터는 firestore.rules로 막는다. 허용할 이메일은 여기에 적지 않는다.
window.FIREBASE_CONFIG={
 apiKey:'AIzaSyBdu6MEBonq6Nm4y5ehAMkkofV6nBjuSDc',
 authDomain:'bank-ip-app.firebaseapp.com',
 projectId:'bank-ip-app',
 storageBucket:'bank-ip-app.firebasestorage.app',
 messagingSenderId:'717178513708',
 appId:'1:717178513708:web:14a39d137d7a62c969e489'
};
// 콘솔에서 이메일/비밀번호 로그인을 켰을 때만 true로 바꾼다
window.FIREBASE_PASSWORD_LOGIN=false;
