// Service worker: permite abrir la app sin conexión y recibir las actualizaciones cuando hay internet.
const V = 'atipico-v1';
const LOCAL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png'];
const EXTRA = [
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js',
  'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(async c => {
    await Promise.allSettled(LOCAL.map(u => c.add(u)));
    await Promise.allSettled(EXTRA.map(u => c.add(new Request(u, { mode: 'no-cors' }))));
  }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  const same = u.origin === self.location.origin;
  const libs = u.hostname === 'www.gstatic.com' || u.hostname === 'cdnjs.cloudflare.com' || u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com';
  if (!same && !libs) return; // Firestore, login y demás van directo a internet
  if (same) { // primero internet (así ves las actualizaciones), si no hay conexión usa la copia guardada
    e.respondWith(fetch(r).then(res => {
      if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); }
      return res;
    }).catch(() => caches.match(r).then(m => m || caches.match('./') || caches.match('index.html'))));
  } else { // librerías: copia guardada y se refresca por detrás
    e.respondWith(caches.match(r).then(m => {
      const net = fetch(r).then(res => { caches.open(V).then(c => c.put(r, res.clone())); return res; }).catch(() => m);
      return m || net;
    }));
  }
});
