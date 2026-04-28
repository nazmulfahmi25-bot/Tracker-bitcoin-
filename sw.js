// ═══════════════════════════════════════════════════════════
// BANTENBITCOIN PWA — Service Worker v2.0
// by nzmlfhmy · Membangun Masa Depan Digital
// ═══════════════════════════════════════════════════════════

const CACHE = 'bantenbitcoin-v2';
const ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icons/icon-72x72.png',
  '/icons/icon-96x96.png',
  '/icons/icon-128x128.png',
  '/icons/icon-144x144.png',
  '/icons/icon-152x152.png',
  '/icons/icon-192x192.png',
  '/icons/icon-384x384.png',
  '/icons/icon-512x512.png',
];

// ── INSTALL ─────────────────────────────────────────────────
self.addEventListener('install', e => {
  console.log('[BB-SW] Installing v2...');
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

// ── ACTIVATE ─────────────────────────────────────────────────
self.addEventListener('activate', e => {
  console.log('[BB-SW] Activating...');
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k !== CACHE).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

// ── FETCH — Cache First, Network Fallback ────────────────────
self.addEventListener('fetch', e => {
  // Skip non-GET & external (kecuali Google Fonts & CoinGecko)
  if (e.request.method !== 'GET') return;

  const url = e.request.url;
  const isExternal = !url.startsWith(self.location.origin);
  const isFont = url.includes('fonts.googleapis.com') || url.includes('fonts.gstatic.com');
  const isAPI  = url.includes('coingecko.com');

  // API calls — network only, no cache (agar harga selalu fresh)
  if (isAPI) {
    e.respondWith(
      fetch(e.request).catch(() =>
        new Response(JSON.stringify({ error: 'offline' }), {
          headers: { 'Content-Type': 'application/json' }
        })
      )
    );
    return;
  }

  // External non-font — bypass
  if (isExternal && !isFont) return;

  // Everything else — cache first
  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) {
        // Update cache in background
        fetch(e.request).then(res => {
          if (res && res.status === 200) {
            caches.open(CACHE).then(c => c.put(e.request, res));
          }
        }).catch(() => {});
        return cached;
      }

      // Not in cache — fetch & store
      return fetch(e.request).then(res => {
        if (!res || res.status !== 200 || res.type === 'opaque') return res;
        const clone = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, clone));
        return res;
      }).catch(() => {
        // Offline fallback untuk halaman
        if (e.request.destination === 'document') {
          return caches.match('/index.html');
        }
      });
    })
  );
});

// ── PUSH NOTIFICATION ────────────────────────────────────────
self.addEventListener('push', e => {
  const data = e.data ? e.data.json() : {
    title: '₿ BantenBitcoin Alert',
    body: 'Ada update penting untuk portofolio Bitcoin-mu!'
  };
  e.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: '/icons/icon-192x192.png',
      badge: '/icons/icon-72x72.png',
      vibrate: [200, 100, 200],
      tag: 'bb-alert',
      renotify: true,
      data: { url: data.url || '/' }
    })
  );
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    clients.matchAll({ type: 'window' }).then(wins => {
      if (wins.length > 0) { wins[0].focus(); return; }
      clients.openWindow(e.notification.data?.url || '/');
    })
  );
});
