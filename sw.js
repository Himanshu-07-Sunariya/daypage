// Needed so phones can show reminder notifications.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((w) => (w[0] ? w[0].focus() : self.clients.openWindow('./'))));
});
