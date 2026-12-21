// This worker is emitted only in production. Its manifest contains local game files.
const { revision, files, shell, levels } = GAME_MANIFEST;
const base = self.registration.scope;
const prefix = 'mega-ramp-' + encodeURIComponent(base) + '-';
const assets = prefix + 'resources';
const startup = prefix + 'shell-' + revision;
const urlFor = path => new URL(path, base).href;
const shellURLs = new Set(shell.map(urlFor));
const versions = new Map(Object.entries(files).map(([path, [hash]]) => [urlFor(path), hash]));

const sizes = new Map(Object.entries(files).map(([path,[hash,size]])=>[cacheKey(urlFor(path),hash),size]));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(startup);
    await cache.addAll([...shellURLs].map(url => new Request(url, {cache:'no-cache'})));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix + 'shell-') && key !== startup) await caches.delete(key);
    }
    const cache = await caches.open(assets);
    const valid = new Set([...versions].map(([url, hash]) => cacheKey(url, hash)));
    for (const request of await cache.keys()) {
      if (!valid.has(request.url)) await cache.delete(request);
    }
    await self.clients.claim();
  })());
});

function cacheKey(url, hash) {
  return url + '?revision=' + hash;
}

// Serialize writes so simultaneous requests cannot exceed the rolling budget.
let writes = Promise.resolve();
async function save(cache, key, response) {
  const size = sizes.get(key);
  if (!size || size > 10 * 1024 * 1024) return;
  await cache.put(key, response);
  const keys = await cache.keys();
  let bytes = 0;
  for (let i = keys.length - 1; i >= 0; i--) {
    bytes += sizes.get(keys[i].url) ?? 0;
    if (keys.length - i > 220 || bytes > 120 * 1024 * 1024) await cache.delete(keys[i]);
  }
}

// Download the stage data without importing or evaluating it in the game.
let prefetch;
self.addEventListener('message', event => {
  const { type, level } = event.data ?? {};
  if (type !== 'cancel-level-prefetch' && type !== 'prefetch-level') return;
  prefetch?.abort();
  if (type !== 'prefetch-level' || !Object.hasOwn(levels, level)) return;
  const controller = new AbortController();
  prefetch = controller;
  event.waitUntil((async () => {
    const cache = await caches.open(assets);
    for (const path of levels[level]) {
      if (controller.signal.aborted) break;
      const url = urlFor(path);
      const key = cacheKey(url, versions.get(url));
      if (await cache.match(key)) continue;
      const response = await fetch(url, { priority: 'low', cache: 'no-cache', signal: controller.signal });
      if (!response.ok || response.status !== 200 || response.redirected ||
          !response.headers.get('content-type')?.includes('javascript')) continue;
      writes = writes.then(() => save(cache, key, response)).catch(() => {});
      await writes;
    }
  })().catch(() => {}).finally(() => {
    if (prefetch === controller) prefetch = undefined;
  }));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('range')) return;
  const url = new URL(request.url);
  if (request.mode === 'navigate' && (url.href.split('?')[0] === base || url.pathname === new URL('index.html',base).pathname)) {
    event.respondWith(fetch(request).catch(async () => (await caches.open(startup)).match(urlFor('index.html'))));
    return;
  }
  if (shellURLs.has(request.url)) {
    event.respondWith(caches.open(startup).then(async cache => await cache.match(request) || fetch(request)).catch(()=>fetch(request)));
    return;
  }
  // Character skins carry a legacy ?art= revision. The manifest already
  // identifies their exact bytes, independent of the requested expression.
  if(url.pathname.includes('/assets/characters/'))url.searchParams.delete('art');
  const hash = versions.get(url.href);
  if (!hash) return;
  const key = cacheKey(url.href, hash);
  const work = (async () => {
    const cache = await caches.open(assets).catch(()=>null);
    const hit = await cache?.match(key).catch(()=>null);
    if (hit) return hit;
    const response = await fetch(request,{cache:request.cache==='force-cache'?'force-cache':'no-cache'});
    if (cache && response.status === 200 && !response.redirected && !response.headers.get('content-type')?.includes('text/html')) {
      const copy = response.clone();
      writes = writes.then(()=>save(cache,key,copy)).catch(()=>{});
    }
    return response;
  })();
  event.respondWith(work);
  event.waitUntil(work.then(()=>writes).catch(()=>{}));
});
