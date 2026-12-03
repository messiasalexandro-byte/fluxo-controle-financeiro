/* Service worker do Fluxo: guarda o app no aparelho para abrir sem internet.
   Ao publicar uma nova versão, aumente o número em CACHE para os aparelhos baixarem os arquivos novos. */
const CACHE = 'fluxo-v2';
const ARQUIVOS = [
  './', './index.html', './manifest.json', './css/styles.css',
  './js/utils.js', './js/store.js', './js/charts.js', './js/analytics.js', './js/views/ui.js', './js/views/inicio.js', './js/views/extrato.js', './js/views/planejar.js', './js/views/contas.js', './js/views/relatorios.js', './js/views/simuladores.js', './js/views/ajustes.js', './js/forms.js', './js/app.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/icon.svg',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Arquivos do app: usa a rede quando há internet (para pegar atualizações) e o cache quando não há.
  if (url.origin === location.origin) {
    e.respondWith(
      fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
        return res;
      }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
    );
    return;
  }
  // Fontes do Google: cache primeiro.
  if (url.host.includes('fonts.googleapis.com') || url.host.includes('fonts.gstatic.com')) {
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return res; })));
  }
});
