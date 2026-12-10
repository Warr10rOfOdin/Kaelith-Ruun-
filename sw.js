// ============================================
// SERVICE WORKER — Kaelith Ruun PWA
// Enables offline play and mobile app install
// ============================================

const CACHE_NAME = 'kaelith-ruun-v30';
const ASSETS = [
    '/',
    '/index.html',
    '/game/style.css',
    '/game/data.js',
    '/game/art.js',
    '/game/world.js',
    '/game/game.js',
    '/game/ui.js',
    '/icons/icon.svg',
    '/manifest.json'
];

// Install — cache all assets
self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))
    );
    self.skipWaiting();
});

// Activate — clean old caches
self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(keys =>
            Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
        )
    );
    self.clients.claim();
});

// Fetch strategy:
//  - Navigations (index.html): network-first so players always get the
//    newest deploy, with cache fallback for offline play
//  - Everything else: cache-first for speed and offline support
self.addEventListener('fetch', event => {
    if (event.request.mode === 'navigate') {
        event.respondWith(
            fetch(event.request).then(response => {
                if (response.status === 200) {
                    const clone = response.clone();
                    caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
                }
                return response;
            }).catch(() => caches.match(event.request).then(c => c || caches.match('/index.html')))
        );
        return;
    }

    event.respondWith(
        caches.match(event.request).then(cached => {
            return cached || fetch(event.request).then(response => {
                // Cache new requests dynamically
                if (response.status === 200) {
                    const clone = response.clone();
                    caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
                }
                return response;
            });
        }).catch(() => {
            // Offline fallback
            if (event.request.mode === 'navigate') {
                return caches.match('/index.html');
            }
        })
    );
});
