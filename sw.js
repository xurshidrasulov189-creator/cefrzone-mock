/* CEFRprep service worker: makes the site installable (PWA) and shows web push reminders.
   It does NOT cache pages, so every update of the site shows at once. Push payload: {title, body, url} (url = '#view'). */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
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
