/*
 * Keeps a copy of the whole game on the device, so it opens at once and plays offline. `npm run build` fills in the
 * list of files and publishes this as sw.js.
 *
 * A new version is fetched while the old one is still in use, and takes over when the player asks for it, or by itself
 * once every window of the game has been closed. It never takes over during a run.
 *
 * Scott's other games live on the same address and share its storage. Only copies whose name starts with PREFIX are
 * ours to delete.
 */
const FILES = __FILES__;
const PREFIX = 'gatecrasher-';
const CACHE = `${PREFIX}__VERSION__`;
const HOME = new URL('./', self.registration.scope).href;
const KNOWN = new Map(FILES.map((file) => [new URL(file.url, HOME).href, file.integrity]));

/** Fetched afresh, and refused if it does not match its fingerprint, so a copy can never mix two versions. */
const requestFor = (url) => new Request(url, { cache: 'reload', integrity: KNOWN.get(url) });

self.addEventListener('install', (event) => {
  // If any file fails, nothing changes and the browser tries again later.
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll([...KNOWN.keys()].map(requestFor))));
});

self.addEventListener('activate', (event) => {
  const old = (name) => name.startsWith(PREFIX) && name !== CACHE;
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter(old).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'update') self.skipWaiting();
});

/** Puts back files that have gone missing, because the browser or another game on this address removed them. */
let refilling = null;
function refill() {
  refilling ??= (async () => {
    const cache = await caches.open(CACHE);
    const found = await Promise.all([...KNOWN.keys()].map(async (url) => ((await cache.match(url)) ? null : url)));
    await cache.addAll(found.filter(Boolean).map(requestFor));
  })()
    .catch(() => {
      // Offline, or a newer version has replaced these files. The game still works for as long as there is a network.
    })
    .finally(() => (refilling = null));
  return refilling;
}

async function answer(event, url) {
  const cache = await caches.open(CACHE);
  const copy = await cache.match(url, { ignoreVary: true });
  if (copy) return copy;
  event.waitUntil(refill());
  return fetch(event.request);
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const { origin, pathname } = new URL(event.request.url);
  const url = origin + pathname === `${HOME}index.html` ? HOME : origin + pathname;
  if (KNOWN.has(url)) event.respondWith(answer(event, url));
});
