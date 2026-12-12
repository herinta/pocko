self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const root = new URL(self.registration.scope);
  const url = new URL(event.notification.data?.url ?? root.href, root);
  if (url.origin !== root.origin || !url.pathname.startsWith(root.pathname)) return;

  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const app = windows.find((client) => {
      const current = new URL(client.url);
      return current.origin === root.origin && current.pathname === root.pathname;
    });
    if (!app) {
      await self.clients.openWindow(url.href);
      return;
    }
    if (url.searchParams.get('habit') === 'lunch') app.postMessage({ type: 'pocko-open-lunch' });
    await app.focus();
  })());
});
