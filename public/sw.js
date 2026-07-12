// 글눈 서비스 워커 (4-2): 형태소 모델(41.7MB) Cache API 캐싱 — 2회차 방문 네트워크 0건
// 버전 키가 바뀌면 activate에서 구 캐시를 지워 재다운로드를 유도한다 (모델 업데이트 경로).
const MODEL_CACHE = 'geulnun-model-v0.21.0';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith('geulnun-model-') && key !== MODEL_CACHE) {
          await caches.delete(key);
        }
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith('/model/')) {
    return; // 모델 외 리소스는 브라우저 기본 동작 (HTTP 캐시)
  }
  event.respondWith(
    (async () => {
      const cache = await caches.open(MODEL_CACHE);
      const hit = await cache.match(event.request);
      if (hit) return hit;
      const res = await fetch(event.request);
      if (res.ok) {
        await cache.put(event.request, res.clone());
      }
      return res;
    })(),
  );
});
