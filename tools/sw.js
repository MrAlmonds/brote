// Trabajador de servicio de NOSO (la compilación rellena las listas; ver tools/pwa.ts).
// La página se pide siempre a la red, para que una versión nueva se vea a la primera; si no hay red o tarda, sale la
// guardada. Lo demás lleva su huella en el nombre o en la dirección, así que se sirve guardado sin preguntar.
const VERSION = '__VERSION__';
const SHELL = ['__SHELL__'];
const ENGINE = ['__ENGINE__'];
const CACHE = 'noso';
const PAGE_WAIT_MS = 3500;

const here = (path) => new URL(path, self.registration.scope).href;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await Promise.all(
        SHELL.map(async (path) => {
          const url = here(path);
          const fixed = path.startsWith('assets/');
          if (fixed && (await cache.match(url))) return;
          const r = await fetch(url, { cache: fixed ? 'default' : 'no-cache' });
          if (r.ok) await cache.put(url, r);
        }),
      );
      // Sin skipWaiting(): si hay una partida abierta con la versión anterior, sus ficheros siguen ahí hasta cerrarla.
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // Fuera lo de versiones anteriores. La música se conserva: no cambia y pesa.
      const keep = new Set([...SHELL, ...ENGINE].map(here));
      const cache = await caches.open(CACHE);
      for (const request of await cache.keys())
        if (!keep.has(request.url) && !request.url.includes('/audio/')) await cache.delete(request);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(here('./')))
    return;
  if (request.mode === 'navigate') event.respondWith(page(event));
  else if (!request.headers.has('range')) event.respondWith(asset(event));
});

async function page(event) {
  const cache = await caches.open(CACHE);
  const index = here('index.html');
  const fresh = fetch(event.request).then((r) => {
    if (r.ok) event.waitUntil(cache.put(index, r.clone()));
    return r;
  });
  const saved = await cache.match(index);
  if (!saved) return fresh;
  const late = new Promise((resolve) => setTimeout(() => resolve(saved), PAGE_WAIT_MS));
  return Promise.race([fresh.catch(() => saved), late]);
}

async function asset(event) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(event.request);
  if (saved) return saved;
  const r = await fetch(event.request);
  const url = new URL(event.request.url);
  const worth =
    url.pathname.includes('/assets/') || url.pathname.includes('/audio/') || url.searchParams.has('v');
  if (r.ok && r.status === 200 && worth) event.waitUntil(cache.put(event.request, r.clone()));
  return r;
}

self.VERSION = VERSION;
