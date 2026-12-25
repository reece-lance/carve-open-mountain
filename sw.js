/* sw.js: keeps a whole copy of the game on the phone, so it opens with no signal. Online you always get the newest version; the copy
   is only used when the network is missing or very slow. */
const V = '8bc7a2d1', NAME = 'carve-' + V, FILES = ['game.js?v=' + V, 'icon-180.png', 'icon-192.png', 'manifest.webmanifest', 'fonts/barlow-condensed-latin-600-normal.woff2', 'fonts/barlow-condensed-latin-700-normal.woff2', 'fonts/barlow-condensed-latin-800-italic.woff2', 'fonts/barlow-latin-500-normal.woff2'];
self.addEventListener('install', (e) => e.waitUntil((async () => { const c = await caches.open(NAME); const r = await fetch('./', { cache: 'reload' }); if (!r.ok || !(await r.clone().text()).includes('game.js?v=' + V)) throw new Error('not this version yet'); await c.put('./', r); await c.addAll(FILES); await self.skipWaiting(); })()));
self.addEventListener('activate', (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('carve-') && k !== NAME && k !== 'carve-save' && k !== 'carve-map') await caches.delete(k); await self.clients.claim(); })()));
const soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms))]);
self.addEventListener('fetch', (e) => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || u.origin !== location.origin) return; const root = new URL('./', location.href).pathname;
  if (q.mode === 'navigate') { if (u.pathname !== root && u.pathname !== root + 'index.html') return; e.respondWith((async () => { try { const r = await soon(fetch(u.href, { cache: 'no-cache' }), 4000); if (r.ok) return r; } catch (x) {} return (await caches.match(root)) || fetch(q); })()); return; }
  // the second mountain is big and hardly ever changes: kept apart, once you have been there
  if (u.pathname === root + 'plagne.js') { e.respondWith((async () => { const c = await caches.open('carve-map'), hit = await c.match(q); if (hit) return hit; const r = await fetch(q); if (r.ok) { for (const k of await c.keys()) await c.delete(k); await c.put(q, r.clone()); } return r; })()); return; }
  if (u.pathname.startsWith(root)) e.respondWith((async () => (await caches.match(q)) || fetch(q))());
});
