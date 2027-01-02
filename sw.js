// 서비스 워커: 한 번 열어 두면 인터넷 없이도 oven이 열린다.
// - 설치할 때 화면 파일과 main.js에서 import를 따라가며 모든 모듈을 미리 받아 둔다 (파일 목록을 손으로 관리하지 않는다)
// - 모든 파일은 네트워크 먼저, 안 되면 받아 둔 것으로 (인터넷이 되면 HTML·JS·CSS가 늘 같은 최신 버전이라 섞이지 않는다)
// - 받아 온 것은 캐시에 덮어써서 다음 오프라인 실행에 쓴다
// 이 파일을 고치면(CACHE 이름을 바꾸면) 브라우저가 새 워커로 갈아 끼우고 예전 캐시를 지운다.
const CACHE = 'oven-v4';
const FONTS = 'oven-fonts'; // 웹폰트(구글 폰트·jsDelivr): 글꼴 파일은 바뀌지 않으니 한 번 받으면 계속 쓴다
const SHELL = ['./', './index.html', './app.css', './manifest.webmanifest',
  './icons/favicon.svg', './icons/apple-touch-icon.png', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png'];
const ENTRY = './src/main.js';

// import 'x' / import … from 'x' / export … from 'x' / import('x') 의 상대 경로
const IMPORTS = /(?:\bfrom\s*|\bimport\s*\(?\s*)['"](\.{1,2}\/[^'"]+)['"]/g;

/** main.js에서 시작해 import를 따라가며 모듈을 모두 캐시에 넣는다 */
async function cacheModules(cache) {
  const seen = new Set();
  const queue = [new URL(ENTRY, self.registration.scope).href];
  while (queue.length) {
    const url = queue.shift();
    if (seen.has(url)) continue;
    seen.add(url);
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) continue;
    await cache.put(url, res.clone());
    const text = await res.text();
    for (const m of text.matchAll(IMPORTS)) queue.push(new URL(m[1], url).href);
  }
}

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(SHELL.map((p) => new Request(p, { cache: 'no-cache' })));
    await cacheModules(cache);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE && key !== FONTS) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET') return;
  // 웹폰트: 글꼴 목록(CSS)은 네트워크 먼저, 글꼴 파일은 받아 둔 것 먼저. 인터넷이 없어도 같은 글꼴로 열린다
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com' || url.hostname === 'cdn.jsdelivr.net') {
    e.respondWith((async () => {
      const cache = await caches.open(FONTS);
      const file = url.hostname === 'fonts.gstatic.com' || url.pathname.endsWith('.woff2');
      if (file) { const hit = await cache.match(req); if (hit) return hit; }
      try {
        const res = await fetch(req);
        if (res.ok || res.type === 'opaque') e.waitUntil(cache.put(req, res.clone()));
        return res;
      } catch {
        return (await cache.match(req)) || Response.error();
      }
    })());
    return;
  }
  if (url.origin !== location.origin) return;
  if (url.pathname.includes('/lab/')) return; // 실험실은 캐시하지 않는다

  // 페이지: 네트워크 먼저. 앱 첫 화면(/ 또는 index.html)을 제대로 받았을 때만 오프라인용으로 저장한다
  // (다른 주소를 직접 열었거나 404가 났을 때 그 내용이 index.html 자리를 덮지 않게)
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const res = await fetch(req);
        const scope = new URL(self.registration.scope).pathname;
        if (res.ok && (url.pathname === scope || url.pathname === scope + 'index.html')) {
          const cache = await caches.open(CACHE);
          e.waitUntil(cache.put('./index.html', res.clone()));
        }
        return res;
      } catch {
        return (await caches.match('./index.html')) || (await caches.match('./')) || Response.error();
      }
    })());
    return;
  }

  // 나머지 파일: 네트워크 먼저 (HTTP 캐시도 서버에 확인하게 no-cache), 안 되면 받아 둔 것으로
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(req, { cache: 'no-cache' });
      if (res.ok) e.waitUntil(cache.put(req, res.clone()));
      return res;
    } catch {
      return (await cache.match(req, { ignoreSearch: true })) || Response.error();
    }
  })());
});
