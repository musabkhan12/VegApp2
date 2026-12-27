// The app opens instantly from the phone and checks for a newer version in the background.
// Prices and orders always come live from the server.
const CACHE = 'shop-v110', MEDIA = 'media-v6';
const SHELL = ['/', '/admin', '/rider', ...['style.css', 'staff.css', 'i18n.js', 'common.js', 'art.js', 'city.js', 'places.js', 'calendar.js'].map((f) => '/shared/' + f), ...['app', 'login', 'weekly', 'map-page', 'kitchen', 'extras', 'recipes', 'cook'].map((f) => `/customer/${f}.js`), '/lang/en.js', '/lang/hi.js', '/lang/mr.js', '/admin/admin.js', '/rider/rider.js', ...['anek-latin', 'anek-rupee', 'anek-devanagari'].map((f) => `/vendor/${f}.woff2`), '/icons/ui.svg'];
const isShell = (p) => SHELL.includes(p);
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => Promise.all(SHELL.map((u) => fetch(u, { cache: 'no-cache' }).then((r) => r.ok && c.put(u, r)))))); });
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  const old = (await caches.keys()).filter((x) => x !== CACHE && x !== MEDIA), had = old.some((x) => x.startsWith('shop-'));
  await Promise.all(old.map((x) => caches.delete(x))); await clients.claim();
  if (had) for (const w of await clients.matchAll()) w.postMessage('new-version'); // an open page still has the old security rules, which can block the map
})()));

/* ---------- alerts ---------- */
self.addEventListener('push', (e) => {
  let n; try { n = e.data.json(); } catch { return; }
  e.waitUntil((async () => {
    const path = n.url.split('#')[0], open = (await clients.matchAll({ type: 'window' })).filter((w) => new URL(w.url).pathname === path);
    if (open.some((w) => w.visibilityState === 'visible' && w.focused)) return; // the open app shows it by itself
    await self.registration.showNotification(n.title, { body: n.body, tag: n.tag, renotify: true, icon: '/icons/icon-192.png', badge: '/icons/badge.png', vibrate: [80, 50, 80], data: { url: n.url }, requireInteraction: n.kind === 'near' || n.kind === 'trouble' });
  })());
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close(); const url = e.notification.data.url, path = url.split('#')[0];
  e.waitUntil((async () => {
    const w = (await clients.matchAll({ type: 'window', includeUncontrolled: true })).find((x) => new URL(x.url).pathname === path);
    if (w) { await w.focus(); w.postMessage({ open: url }); } else await clients.openWindow(url);
  })());
});

let checked = 0;
async function check() { // fetch every app file together, so an old page never meets a new script
  if (Date.now() - checked < 10000) return; checked = Date.now();
  const c = await caches.open(CACHE);
  const got = await Promise.all(SHELL.map(async (u) => [u, await fetch(u, { cache: 'no-cache' }), await c.match(u)]));
  if (got.some(([, r]) => !r.ok)) return;
  const fresh = got.some(([, r, old]) => old && old.headers.get('etag') !== r.headers.get('etag'));
  await Promise.all(got.map(([u, r]) => c.put(u, r)));
  if (fresh) for (const w of await clients.matchAll()) w.postMessage('new-version');
}
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  if (isShell(u.pathname)) {
    if (e.request.mode === 'navigate') e.waitUntil(check().catch(() => {}));
    return e.respondWith(caches.open(CACHE).then((c) => c.match(u.pathname)).then((r) => r || fetch(e.request)));
  }
  if (/^\/(vendor|products|photos|img|art)\//.test(u.pathname)) return e.respondWith((async () => {
    const c = await caches.open(MEDIA), old = await c.match(e.request); if (old) return old;
    const r = await fetch(e.request); if (r.ok) e.waitUntil(c.put(e.request, r.clone())); return r;
  })());
  e.respondWith(fetch(e.request).catch(async () => (await caches.match(e.request)) || Response.error()));
});
