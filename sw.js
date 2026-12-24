/* CEFRprep service worker: makes the site installable (PWA) and shows web push reminders.
   Pages are never cached (every update shows at once). Since 2026-12-13 versioned files (*.js / *.css with ?v=N)
   are served from a local copy after the first download (cache-first since 2026-12-14, no background re-download), so the second visit opens much faster on a slow connection; a new ?v= is a
   new file, and the older copy of the same file is dropped. Push payload: {title, body, url} (url = '#view'). */
const STATIC = 'cp-static-1', PAGES = 'cp-pages-1', OFF = 'offline.html';
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  /* a page opened without internet: our own short page instead of the browser's error (2026-12-24). Online nothing changes. */
  if (r.mode === 'navigate') { e.respondWith(fetch(r).catch(x => caches.open(PAGES).then(c => c.match(OFF)).then(h => { if (h) return h; throw x }))); return }
  let u; try { u = new URL(r.url) } catch (x) { return }
  if (u.origin !== self.location.origin || !/[?&]v=/.test(u.search) || !/\.(js|css)$/.test(u.pathname)) return;
  /* cache-first (2026-12-14): a ?v= file never changes (a change always gets a new ?v=), so a cached copy is answered at once and
     is NOT downloaded again in the background (stale-while-revalidate re-fetched every file on every visit). */
  e.respondWith(caches.open(STATIC).then(c => c.match(r).then(hit => {
    if (hit) return hit;
    return fetch(r).then(res => {
      if (res.ok) { c.put(r, res.clone()); c.keys().then(K => K.forEach(k => { const o = new URL(k.url); if (o.pathname === u.pathname && o.search !== u.search) c.delete(k) })) }
      return res;
    });
  })).catch(() => fetch(r)));
});
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(PAGES).then(c => c.add(new Request(OFF, { cache: 'reload' }))).catch(() => { })) });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(K => Promise.all(K.filter(k => k.startsWith('cp-static-') && k !== STATIC).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {} } catch (x) { d = { body: e.data && e.data.text() } }
  e.waitUntil(self.registration.showNotification(d.title || 'CEFRprep', {
    body: d.body || '', icon: 'brand/icon-192.png', badge: 'brand/favicon-32.png', tag: d.tag || 'cefrprep', renotify: true,
    data: { url: d.url || '#home' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const hash = String((e.notification.data && e.notification.data.url) || '#home');
  const target = new URL('./?src=push' + (hash.startsWith('#') ? hash : '#' + hash), self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(L => {
    for (const c of L) if (c.url.startsWith(self.registration.scope)) { c.postMessage({ go: hash }); return c.focus() }
    return self.clients.openWindow(target);
  }));
});
