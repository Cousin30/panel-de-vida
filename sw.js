// Panel de Vida — ayudante para los videos de Google Drive.
// Google rechaza que un <video> de otra página pida el archivo directamente, pero sí acepta
// la misma petición hecha "a mano" (modo CORS). Este ayudante recibe las peticiones del
// reproductor en /__drive/ID y las reenvía a la API de Drive de esa forma, por partes (Range),
// para que se pueda adelantar y retroceder. No guarda nada.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  const m = url.pathname.match(/\/__drive\/([\w-]{20,})$/);
  if (!m) return;
  const key = url.searchParams.get('key') || '';
  const headers = {};
  const range = e.request.headers.get('range');
  if (range) headers.Range = range;
  e.respondWith(
    fetch(`https://www.googleapis.com/drive/v3/files/${m[1]}?alt=media&key=${encodeURIComponent(key)}`, {
      headers, mode: 'cors', credentials: 'omit', cache: 'no-store'
    })
  );
});
