const panel = new URL('/painel-mensagens.html', self.location.origin).href;
self.addEventListener('push', event => {
  // Do not render anything from the incoming payload.
  event.waitUntil(self.registration.showNotification('Nova mensagem no site', {
    body: 'Toque para abrir o painel de mensagens.',
    icon: '/avisos-contato-192.png',
    tag: 'mayconbrown-contato'
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const current = windows.find(c => c.url === panel);
    if (current) await current.focus();
    else await self.clients.openWindow(panel);
  })());
});
