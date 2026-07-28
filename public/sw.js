/* Bujeet service worker.
 *
 * Design goals (in order): never pin a user to a stale bundle; work offline.
 *
 * Strategy:
 *  - Navigations: NETWORK-FIRST. Fresh index.html wins whenever the user is
 *    online; the cached copy is only an offline fallback. index.html
 *    references content-hashed asset filenames, so a fresh index always
 *    pulls fresh assets.
 *  - Same-origin static assets: CACHE-FIRST. Safe because Vite emits
 *    content-hashed filenames — a given URL's content never changes.
 *  - Updates: skipWaiting() on install + clients.claim() on activate, and
 *    activate deletes every cache that isn't CACHE_NAME. Bump CACHE_NAME to
 *    force a clean slate.
 *
 * All paths are RELATIVE (resolved against this file's location) because the
 * app is served from a repo subpath on GitHub Pages.
 */

'use strict';

const CACHE_NAME = 'bujeet-v1'; // bump to invalidate all cached content

const PRECACHE_URLS = ['./', './index.html'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;

  // Never intercept non-GET or cross-origin requests. (The app makes no
  // cross-origin requests by design; this is defense in depth.)
  if (request.method !== 'GET') return;
  if (new URL(request.url).origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    // Network-first for page loads: online users always get the newest
    // index.html; the cache is only the offline fallback.
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put('./index.html', copy))
              .catch(() => {});
          }
          return response;
        })
        .catch(() =>
          caches
            .match('./index.html')
            .then((cached) => cached || Response.error()),
        ),
    );
    return;
  }

  // Static assets: cache-first, populating the cache in the background on
  // miss. Hashed filenames make stale entries impossible for bundle assets.
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches
            .open(CACHE_NAME)
            .then((cache) => cache.put(request, copy))
            .catch(() => {});
        }
        return response;
      });
    }),
  );
});
