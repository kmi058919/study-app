// オフラインでも開けるように、アプリのファイルを端末に保存しておく
const CACHE = 'study-app-v0.3.2';
const FILES = ['./', './index.html', './lp.css', './lp.js', './app.html', './styles.css', './plan.js', './app.js', './auth.js', './firebase-config.js', './manifest.webmanifest', './icon.svg', './images/app-today.webp', './images/feature-tasks.svg', './images/feature-reschedule.svg', './images/feature-pin.svg', './images/feature-footprints.svg', './images/feature-scan.svg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

// 新しい版があればそれを使い、つながらないときだけ保存した版を使う
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin && !url.hostname.endsWith('fonts.googleapis.com') && !url.hostname.endsWith('fonts.gstatic.com')) return;
  e.respondWith(
    fetch(e.request)
      .then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
