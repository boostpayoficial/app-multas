const CACHE_NAME = 'defesacerta-shell-v1';
const SHELL_ASSETS = [
  '/',
  '/manifest.json',
  '/logo.webp',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png',
  '/icons/badge-96x96.png',
  '/icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

// Nunca faz cache de rotas /api (garante isolamento absoluto entre contas)
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  // Navegação: network-first com fallback para shell
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match('/'))
    );
    return;
  }

  // Assets estáticos: stale-while-revalidate
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});

// Web Push real (VAPID) — funciona com o app totalmente fechado e tela bloqueada
self.addEventListener('push', (event) => {
  let payload = {
    title: 'DefesaCerta',
    body: 'Você tem uma atualização importante sobre seus recursos.',
    url: '/',
    tag: 'defesacerta-alert',
  };

  if (event.data) {
    try {
      payload = { ...payload, ...event.data.json() };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  const options = {
    body: payload.body,
    icon: '/icons/icon-192x192.png',
    // Ícone monocromático 96x96 PNG32 (silhueta branca em fundo transparente) para barra de status Android
    badge: '/icons/badge-96x96.png',
    tag: payload.tag || 'defesacerta-alert',
    renotify: true,
    vibrate: [150, 80, 150],
    data: {
      url: payload.url || '/',
    },
    actions: payload.actions || [
      { action: 'open', title: 'Abrir app' },
    ],
  };

  event.waitUntil(
    self.registration.showNotification(payload.title || 'DefesaCerta', options)
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.navigate(targetUrl).catch(() => {});
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
