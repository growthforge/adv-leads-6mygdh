const SHELL_PREFIX = 'atelier-leads-shell-';
const SHELL_CACHE = `${SHELL_PREFIX}v2`;
const DATA_CACHE = 'atelier-leads-encrypted-data-v1';
const FONT_CACHE = 'atelier-leads-fonts-v1';
const FONT_HOSTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com']);
const scope = self.registration.scope;
const scopeUrl = new URL('./', scope);
const dataUrl = new URL('./data.json', scopeUrl).href;
const shellPaths = [
  './', './index.html', './styles.css', './app.js', './manifest.json',
  './js/app.js', './js/data.js', './js/crypto.js', './js/key-store.js', './js/follow-ups.js',
  './js/router.js', './js/install.js', './js/dom.js',
  './js/views/unlock.js', './js/views/status.js', './js/views/home.js', './js/views/lead.js', './js/views/settings.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png', './icons/favicon.png'
];
const shellUrls = shellPaths.map((path) => new URL(path, scopeUrl).href);
const shellSet = new Set(shellUrls);

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL_CACHE).then((cache) => cache.addAll(shellUrls)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith(SHELL_PREFIX) && name !== SHELL_CACHE).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

function base64Length(value) {
  if (typeof value !== 'string' || !value || value.length % 4 !== 0) return 0;
  try { return atob(value).length; } catch { return 0; }
}

function cacheableEnvelope(value) {
  return value && value.pending !== true && value.v === 1 && value.alg === 'AES-256-GCM'
    && value.kdf === 'PBKDF2-SHA256' && value.iter === 600000
    && typeof value.updated === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.updated)
    && base64Length(value.salt) === 16 && base64Length(value.iv) === 12 && base64Length(value.ct) >= 17;
}

async function maybeCacheData(response) {
  if (!response.ok) return;
  const inspection = response.clone();
  const cachedCopy = response.clone();
  let value;
  try { value = await inspection.json(); } catch { return; }
  if (!cacheableEnvelope(value)) return;
  try {
    const cache = await caches.open(DATA_CACHE);
    await cache.put(dataUrl, cachedCopy);
  } catch {}
}

async function cachedOfflineData() {
  const cache = await caches.open(DATA_CACHE);
  const cached = await cache.match(dataUrl);
  if (!cached) return Response.error();
  const headers = new Headers(cached.headers);
  headers.set('X-Atelier-Source', 'offline-cache');
  return new Response(await cached.arrayBuffer(), { status: 200, headers });
}

async function networkFirstData(request) {
  let response;
  try {
    response = await fetch(request);
  } catch {
    return cachedOfflineData();
  }
  await maybeCacheData(response);
  return response;
}

async function cacheFirstShell(request) {
  const cache = await caches.open(SHELL_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok && shellSet.has(request.url)) await cache.put(request, response.clone());
  return response;
}

async function fetchFont(request) {
  const response = await fetch(request);
  if (response.ok || response.type === 'opaque') {
    const cache = await caches.open(FONT_CACHE);
    await cache.put(request, response.clone());
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin === scopeUrl.origin && url.href === dataUrl) {
    event.respondWith(networkFirstData(request));
    return;
  }
  if (url.origin === scopeUrl.origin && url.href.startsWith(scopeUrl.href) && (request.mode === 'navigate' || shellSet.has(url.href))) {
    event.respondWith(cacheFirstShell(request));
    return;
  }
  if (FONT_HOSTS.has(url.hostname)) {
    const network = fetchFont(request);
    const cached = caches.open(FONT_CACHE).then((cache) => cache.match(request));
    event.waitUntil(network.then(() => undefined).catch(() => undefined));
    event.respondWith(cached.then((response) => response || network));
  }
});
