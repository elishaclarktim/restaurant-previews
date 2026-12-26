/* Pins offline support: the app's own files come from the network when online
   (so updates show up right away) and from the cache when offline. */
const CACHE = 'pins-v291';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'pull-refresh.js', 'burst-looks.js', 'burst-camera.js', 'burst-gif-worker.js', 'glass-lens.js', 'place-photos.js', 'place-videos.js', 'vendor/qrcode.min.js', 'vendor/supabase.js', 'cloud.js',
  'manifest.webmanifest', 'fonts/manrope-latin.woff2', 'icons/icon-192.png',
  'map3d.js', 'map-key.js', 'map-settings.js', 'map-overlays.js', 'city-news.js', 'city-page.js', 'weather.js', 'weather-effects.js', 'overlaps.js', 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css',
  'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(
  () => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.pathname.includes('/img/videos/')) return; // videos stream with range requests: leave them to the browser
  if (url.hostname === 'photon.komoot.io') return; // place search answers are always fresh, never cached
  if (url.pathname.includes('/interpreter')) return; // business website lookups (Overpass) go straight to the internet
  if (url.hostname.endsWith('mapbox.com')) return; // Mapbox's map is never cached (their rules), straight to the internet
  // music search and song previews go straight to the internet. Otherwise a failed search
  // got the app's own page back as its answer, which showed as "couldn't reach the music search".
  const MUSIC_HOSTS = ['itunes.apple.com', 'mzstatic.com', 'deezer.com', 'dzcdn.net'];
  const isMusic = MUSIC_HOSTS.some(host => url.hostname === host || url.hostname.endsWith('.' + host));
  if (isMusic) return;
  // Pins' server (Supabase): photos are kept once seen (they never change, and the free plan counts
  // every download); everything else (accounts, posts, comments) always comes straight from the server
  if (url.hostname.endsWith('.supabase.co')) {
    const isServerPhoto = url.pathname.startsWith('/storage/v1/object/public/');
    if (!isServerPhoto) return;
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
      }
      return res;
    })));
    return;
  }
  const photo = url.origin === location.origin && url.pathname.includes('/img/');
  // map tile files only (a zoom/x/y path ending in .pbf or .png). The map style and its
  // index are left out, so the map always follows OpenFreeMap's latest version.
  const isMapTile = /\/\d+\/\d+\/\d+\.(pbf|png)$/.test(url.pathname);
  const tile = isMapTile || url.hostname === 'server.arcgisonline.com';
  if (photo || tile) { // pictures and map tiles: cache first, keep what we've seen
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok || res.type === 'opaque') {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
      }
      return res;
    })));
    return;
  }
  // everything else: network first, cache as the fallback
  e.respondWith(fetch(req, url.origin === location.origin ? {
    cache: 'no-cache'
  } : {}).then(res => {
    if (res.ok && (url.origin === location.origin || url.hostname === 'unpkg.com')) {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy));
    }
    return res;
  }).catch(() => caches.match(req, {
    ignoreSearch: true
  }).then(hit => hit || caches.match('index.html'))));
});

// tapping a notification opens Pins (or brings it to the front if it's already open)
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(windows => {
    const openWindow = windows[0];
    if (openWindow) {
      return openWindow.focus();
    }
    return self.clients.openWindow('./');
  }));
});
