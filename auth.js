// ログインのしくみ。Firebase の設定があれば Google ログイン、なければお試しモード。
// アプリ側には window.Auth として、同じ使い方を見せる。
// ファイルを直接開いても動くように、ふつうのスクリプトとして読み込む。
(function () {
'use strict';
const FIREBASE_VERSION = '13.3.0';
const DEMO_KEY = 'study-app-demo-user';

const listeners = [];
const Auth = {
  mode: 'demo',          // 'google' または 'demo'
  user: null,            // { uid, name, email, photo } またはログアウト中は null
  ready: false,
  error: null,
  onChange(cb) { listeners.push(cb); if (this.ready) cb(this.user); },
  async signIn() {},
  async signOut() {},
};
window.Auth = Auth;
window.dispatchEvent(new Event('auth-ready'));

function emit(user) {
  Auth.user = user;
  Auth.ready = true;
  listeners.forEach(cb => cb(user));
}

function store(fn) { try { return fn(); } catch (e) { return null; } }

function setupDemo(error) {
  const guest = { uid: 'guest', name: 'ゲスト', email: '', photo: '' };
  Auth.mode = 'demo';
  Auth.error = error || null;
  Auth.signIn = async () => { store(() => localStorage.setItem(DEMO_KEY, '1')); emit(guest); };
  Auth.signOut = async () => { store(() => localStorage.removeItem(DEMO_KEY)); emit(null); };
  emit(store(() => localStorage.getItem(DEMO_KEY)) ? guest : null);
}

async function setupGoogle(config) {
  const base = 'https://www.gstatic.com/firebasejs/' + FIREBASE_VERSION + '/';
  const [{ initializeApp }, A] = await Promise.all([
    import(base + 'firebase-app.js'),
    import(base + 'firebase-auth.js'),
  ]);
  const app = initializeApp(config);
  const auth = A.getAuth(app);
  auth.languageCode = 'ja';
  const provider = new A.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });

  Auth.mode = 'google';
  Auth.signIn = async () => {
    try {
      await A.signInWithPopup(auth, provider);
    } catch (e) {
      // ポップアップが使えない環境では、ページを移動する方式に切り替える
      if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) {
        await A.signInWithRedirect(auth, provider);
      } else if (e && e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') {
        throw e;
      }
    }
  };
  Auth.signOut = () => A.signOut(auth);
  A.getRedirectResult(auth).catch(() => {});
  A.onAuthStateChanged(auth, u => emit(u ? {
    uid: u.uid,
    name: u.displayName || '',
    email: u.email || '',
    photo: u.photoURL || '',
  } : null));
}

const config = window.FIREBASE_CONFIG;
if (config && config.apiKey) {
  setupGoogle(config).catch(e => {
    console.error(e);
    setupDemo('Googleログインの準備に失敗したため、お試しモードで動いています。');
  });
} else {
  setupDemo();
}
})();
