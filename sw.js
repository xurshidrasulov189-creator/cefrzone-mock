/* CEFRprep service worker: makes the site installable (PWA) and shows web push reminders.
   Pages are never cached (every update shows at once). Since 2026-12-13 versioned files (*.js / *.css with ?v=N)
   are served from a local copy after the first download, so the second visit opens much faster on a slow connection; a new ?v= is a
   new file, and the older copy of the same file is dropped. Push payload: {title, body, url} (url = '#view'). */
const STATIC = 'cp-static-1';
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  let u; try { u = new URL(r.url) } catch (x) { return }
  if (u.origin !== self.location.origin || !/[?&]v=/.test(u.search) || !/\.(js|css)$/.test(u.pathname)) return;
  /* stale-while-revalidate: answer from the cache at once, refresh the copy in the background (so a file changed
     without a new ?v= still updates on the next visit) */
  e.respondWith(caches.open(STATIC).then(c => c.match(r).then(hit => {
    const net = fetch(r).then(res => {
      if (res.ok) { c.put(r, res.clone()); c.keys().then(K => K.forEach(k => { const o = new URL(k.url); if (o.pathname === u.pathname && o.search !== u.search) c.delete(k) })) }
      return res;
    });
    if (hit) { e.waitUntil(net.catch(() => { })); return hit }
    return net;
  })).catch(() => fetch(r)));
});
self.addEventListener('install', () => self.skipWaiting());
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
