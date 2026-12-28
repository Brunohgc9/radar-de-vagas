self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(clients.claim()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(d.titulo || 'Radar de vagas', { body: d.texto || 'Há vagas novas.', icon: '/icone-192.png', badge: '/icone-96.png', lang: 'pt-BR', data: { url: d.url } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const u = e.notification.data?.url, url = /^https:\/\//.test(u ?? '') ? u : '/';
  e.waitUntil((async () => {
    if (url === '/') { const [a] = await clients.matchAll({ type: 'window' }); if (a) return a.focus(); }
    return clients.openWindow(url);
  })());
});
