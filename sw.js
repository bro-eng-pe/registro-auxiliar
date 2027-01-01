/* Registro Auxiliar: funciona sin internet */
const CACHE = 'registro-auxiliar-v2.8.1';
const BASE = ['./', './index.html', './manifest.json', './icono-192.png', './icono-512.png', './favicon.png', './icono-maskable-192.png', './icono-maskable-512.png'];
const CDN = [];
const ESPERA = 6000;   // ms que se espera a la red antes de abrir la copia guardada
self.addEventListener('install', e => {
  // 'no-cache': la copia de una versión nueva se pide siempre a GitHub. Sin esto, si la app se abrió hace menos de 10 minutos,
  // el navegador entregaba su copia anterior y la versión nueva quedaba instalada con la página vieja.
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE.map(u => new Request(u, { cache: 'no-cache' }))).then(() => Promise.all(CDN.map(u => fetch(u, { mode: 'cors' }).then(r => r.ok && c.put(u, r)).catch(() => null))))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname.endsWith('script.google.com') || url.hostname.endsWith('googleusercontent.com')) return;
  if (req.mode === 'navigate' || url.pathname.endsWith('index.html')) {
    // Primero la red (para recibir actualizaciones). Se usa la copia guardada si no hay internet, si la red responde con error
    // o si tarda más de ESPERA ms (internet lento del colegio). Solo se guarda una respuesta correcta: una página de error nunca reemplaza a la app.
    let guardar = Promise.resolve();
    const red = fetch(req).then(r => { if (r.ok && r.type === 'basic') { const c = r.clone(); guardar = caches.open(CACHE).then(k => k.put('./index.html', c)); } return r; });
    e.waitUntil(red.then(() => guardar, () => null));
    e.respondWith(caches.match('./index.html').then(copia => {
      if (!copia) return red;   // primera vez: hay que esperar a la red
      const buena = red.then(r => (r.ok || r.type === 'opaqueredirect' ? r : copia), () => copia);
      return Promise.race([buena, new Promise(res => setTimeout(() => res(copia), ESPERA))]);
    }));
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
    if (r.ok && (url.origin === location.origin || url.hostname.includes('cdnjs') || url.hostname.includes('fonts.g'))) { const c = r.clone(); caches.open(CACHE).then(k => k.put(req, c)); }
    return r;
  }).catch(() => hit)));
});
