// Service worker do app do ZenSpy. So existe pra o site poder ser instalado e mostrar uma tela amigavel sem internet.
// Nao guarda paginas nem dados (tudo vem sempre da rede), entao nunca serve uma versao velha do site.
// "Navigation preload": a pagina comeca a vir da rede enquanto o service worker ainda esta acordando
// (sem isso, cada abertura/reload esperava ele ligar antes de pedir a pagina).
const CACHE = 'zenspy-offline-2';
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(['/offline.html', '/app-icon-192.png'])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(Promise.all([
    caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))),
    self.registration.navigationPreload ? self.registration.navigationPreload.enable().catch(() => {}) : null
  ]).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith((async () => {
    try { return (await e.preloadResponse) || await fetch(e.request); }
    catch (err) { return (await caches.match('/offline.html')) || Response.error(); }
  })());
});
