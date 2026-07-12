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
      let cache;
      try {
        cache = await caches.open(MODEL_CACHE);
        const hit = await cache.match(event.request);
        if (hit) return hit;
      } catch (cacheError) {
        console.warn('[sw] 캐시 열기 또는 매칭 실패 (네트워크 페치로 폴백):', cacheError);
      }

      try {
        const res = await fetch(event.request);
        if (res.ok && cache) {
          // 42MB 모델 파일의 캐시 쓰기(QuotaExceeded, NetworkError 등) 예외를 감싸서
          // 캐시 저장 실패가 메인 리소스 다운로드를 방해하지 않도록 보호
          try {
            await cache.put(event.request, res.clone());
          } catch (putError) {
            console.warn('[sw] 모델 캐시 저장 실패 (메인 로딩은 정상 진행):', putError);
          }
        }
        return res;
      } catch (fetchError) {
        console.error('[sw] 모델 파일 네트워크 요청 실패:', fetchError);
        throw fetchError;
      }
    })(),
  );
});
