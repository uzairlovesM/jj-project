// Nexora Live Service Worker — Push & Daily Auto-Notifications ONLY.
// Intentionally does NOT cache HTML, RSC, or API responses so every request
// communicates live with the backend even on slow connections.

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  const showFallback = () =>
    self.registration.showNotification('Nexora Daily Pulse', {
      body: 'New quiz challenges and circle activity are waiting for you.',
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: 'nexora-daily-pulse',
      data: { url: '/dashboard' },
      vibrate: [120, 60, 120],
    });

  if (event.data) {
    try {
      const parsed = event.data.json();
      event.waitUntil(
        self.registration.showNotification(
          typeof parsed.title === 'string' ? parsed.title : 'Nexora Daily Pulse',
          {
            body:
              typeof parsed.body === 'string'
                ? parsed.body
                : 'New quiz challenges and circle activity are waiting for you.',
            icon: '/icon-192.png',
            badge: '/icon-192.png',
            tag: typeof parsed.tag === 'string' ? parsed.tag : 'nexora-daily-pulse',
            data: {
              url: typeof parsed.url === 'string' && parsed.url.startsWith('/') ? parsed.url : '/dashboard',
            },
            vibrate: [120, 60, 120],
          },
        ),
      );
      return;
    } catch {
      // Empty or non-JSON tickle push falls through to live backend fetch below
    }
  }

  // Tickle push received (even when Chrome is closed) — fetch fresh live digest
  event.waitUntil(
    fetch('/api/notifications/daily-digest', { cache: 'no-store', credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((digest) => {
        if (!digest || typeof digest.title !== 'string') return showFallback();
        return self.registration.showNotification(digest.title, {
          body: typeof digest.body === 'string' ? digest.body : 'Check your latest Nexora updates.',
          icon: '/icon-192.png',
          badge: '/icon-192.png',
          tag: typeof digest.tag === 'string' ? digest.tag : 'nexora-daily-pulse',
          data: {
            url: typeof digest.url === 'string' && digest.url.startsWith('/') ? digest.url : '/dashboard',
          },
          vibrate: [120, 60, 120],
        });
      })
      .catch(() => showFallback()),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl =
    event.notification.data && typeof event.notification.data.url === 'string'
      ? event.notification.data.url
      : '/dashboard';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client && client.url.includes(self.location.origin)) {
          if ('navigate' in client) void client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
      return undefined;
    }),
  );
});
