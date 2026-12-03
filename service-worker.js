'use strict';
const PREFIX = 'angle-meter-web-';
const CACHE = PREFIX + '2.6';
const BASE = new URL('./', self.location.href);
const BASE_PAGE = BASE.href;
const FIRST_PAGE = new URL('index.html?v=2.6', BASE).href;
const ASSETS = new Set([
  'manifest.webmanifest',
  'drop-test-guide.html',
  'icons/angle-192.png',
  'icons/angle-512.png',
  'icons/angle-maskable-512.png'
].map(path => new URL(path, BASE).href));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const page = await fetch(FIRST_PAGE, { cache: 'reload' });
    if (!page.ok || !(await page.clone().text()).includes('v2.6')) {
      throw new Error('Matching Angle Meter app is not available yet.');
    }
    await cache.addAll([...ASSETS].map(url => new Request(url, { cache: 'reload' })));
    await cache.put(BASE_PAGE, page);
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await Promise.all((await caches.keys()).filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== BASE.origin || !url.pathname.startsWith(BASE.pathname)) return;
  if (req.mode === 'navigate' && (url.pathname === BASE.pathname || url.pathname === BASE.pathname + 'index.html')) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(req, { cache: 'no-cache' });
        if (response.ok) {
          try { await cache.put(BASE_PAGE, response.clone()); } catch {}
          return response;
        }
        return (await cache.match(BASE_PAGE)) || response;
      } catch {
        return (await cache.match(BASE_PAGE)) || new Response('오프라인으로 사용하려면 온라인에서 먼저 한 번 열어주세요.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }});
      }
    })());
  } else if (ASSETS.has(url.href)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      return (await cache.match(req)) || fetch(req);
    })());
  }
});
