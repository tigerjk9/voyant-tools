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
      // 캐시 조회 실패조차 네트워크 폴백으로 이어지도록 전 단계를 방어한다
      let cache = null;
      try {
        cache = await caches.open(MODEL_CACHE);
        const hit = await cache.match(event.request);
        if (hit) return hit;
      } catch (error) {
        console.warn('[sw] 모델 캐시 조회 실패 — 네트워크로 폴백:', error);
      }
      const res = await fetch(event.request);
      if (res.ok && cache) {
        // 42MB 스트림 저장 중 끊김(NetworkError·QuotaExceeded)이 나도
        // 원 응답은 분석 엔진에 그대로 전달되어야 한다 — 저장 실패는 로깅만 하고 무시
        try {
          await cache.put(event.request, res.clone());
        } catch (error) {
          console.warn('[sw] 모델 캐시 저장 실패 — 다음 방문에 재시도:', error);
        }
      }
      return res;
    })(),
  );
});
