// Service worker do app do ZenSpy. So existe pra o site poder ser instalado e mostrar uma tela amigavel sem internet.
// Nao guarda paginas nem dados (tudo vem sempre da rede), entao nunca serve uma versao velha do site.
const CACHE = 'zenspy-offline-2';
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(['/offline.html', '/app-icon-192.png'])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => caches.match('/offline.html')));
});
