// Panel de Vida — ayudante en segundo plano (service worker).
// 1) Abre la app aunque no haya internet (guarda una copia de la página).
// 2) Reproduce los episodios descargados sin internet, por partes, para poder adelantar.
// 3) Videos de Google Drive: Google rechaza que un <video> de otra página pida el archivo,
//    pero acepta la misma petición hecha "a mano" (modo CORS); aquí se reenvía así.
const SHELL = 'pv-shell-v2';
const OFFLINE = 'pv-offline-v1';
const SHELL_FILES = ['./', 'index.html', 'css/styles.css', 'js/app.js', 'js/i18n.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png', 'icons/icon.svg'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(SHELL).then(c => Promise.all(SHELL_FILES.map(f => c.add(new Request(f, { cache: 'reload' })).catch(() => {})))));
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('pv-shell-') && k !== SHELL) await caches.delete(k);
  await self.clients.claim();
})()));

// lista de videos descargados (sin parámetros), para decidir rápido si se sirven desde el dispositivo
const keyOf = u => { const x = new URL(u); return x.origin + x.pathname; };
let offlineKeys = null;
const loadKeys = () => caches.open(OFFLINE).then(c => c.keys()).then(rs => { offlineKeys = new Set(rs.map(r => keyOf(r.url))); return offlineKeys; });
let keysReady = loadKeys();
self.addEventListener('message', e => { if (e.data && e.data.type === 'offline-refresh') keysReady = loadKeys(); });

const isMedia = url => /\/__drive\/[\w-]{20,}$/.test(url.pathname) || /\.(mp4|m4v|webm|mov|ogv)$/i.test(url.pathname);

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.pathname.endsWith('/sw.js')) return;

  if (isMedia(url)) {
    const k = keyOf(req.url), drive = url.pathname.match(/\/__drive\/([\w-]{20,})$/);
    if (offlineKeys) {
      if (offlineKeys.has(k)) { e.respondWith(fromCache(req)); return; }
      if (drive) { e.respondWith(fromDrive(req, drive[1], url)); return; }
      return; // video normal: lo maneja el navegador
    }
    // el ayudante acaba de arrancar: primero mira si está descargado
    e.respondWith(keysReady.then(set => set.has(k) ? fromCache(req) : drive ? fromDrive(req, drive[1], url) : fetch(req)));
    return;
  }

  if (url.origin === self.location.origin) { e.respondWith(networkFirst(req)); return; }
  if (/(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) { e.respondWith(cacheFirst(req)); }
});

function fromDrive(req, id, url) {
  const headers = {};
  const range = req.headers.get('range');
  if (range) headers.Range = range;
  return fetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media&key=${encodeURIComponent(url.searchParams.get('key') || '')}`, {
    headers, mode: 'cors', credentials: 'omit', cache: 'no-store'
  });
}

// entrega el video guardado, por partes (Range) para poder adelantar y retroceder
async function fromCache(req) {
  const c = await caches.open(OFFLINE);
  const r = await c.match(req.url, { ignoreSearch: true });
  if (!r) return fetch(req);
  const blob = await r.blob(), size = blob.size, type = r.headers.get('content-type') || 'video/mp4';
  const range = req.headers.get('range');
  if (!range) return new Response(blob, { status: 200, headers: { 'Content-Type': type, 'Content-Length': String(size), 'Accept-Ranges': 'bytes' } });
  const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
  let start = m[1] ? +m[1] : 0, end = m[2] ? +m[2] : size - 1;
  if (!m[1] && m[2]) { start = Math.max(0, size - +m[2]); end = size - 1; }
  end = Math.min(end, size - 1);
  if (start >= size) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  return new Response(blob.slice(start, end + 1), {
    status: 206,
    headers: { 'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' }
  });
}

// la página: primero internet (para tener siempre lo último); sin internet, la copia guardada
async function networkFirst(req) {
  const c = await caches.open(SHELL);
  try {
    const r = await fetch(req);
    if (r.ok) c.put(req, r.clone()).catch(() => {});
    return r;
  } catch (err) {
    const hit = await c.match(req, { ignoreSearch: true })
      || (req.mode === 'navigate' ? (await c.match('./', { ignoreSearch: true })) || (await c.match('index.html', { ignoreSearch: true })) : null);
    if (hit) return hit;
    throw err;
  }
}
async function cacheFirst(req) {
  const c = await caches.open(SHELL);
  const hit = await c.match(req);
  if (hit) return hit;
  const r = await fetch(req);
  c.put(req, r.clone()).catch(() => {});
  return r;
}
