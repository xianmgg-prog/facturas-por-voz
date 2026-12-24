// Con conexión usa siempre la última versión; sin ella, la guardada.
const C = 'facturas-1', F = ['./', 'estilo.css', 'voz.js', 'demo.js', 'app.js', 'instalar.js', 'jspdf.umd.min.js', 'jszip.min.js', 'icono.svg', 'icono-192.png', 'app.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(F)).then(() => skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('facturas-') && x !== C).map(x => caches.delete(x)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
