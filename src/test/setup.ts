import '@testing-library/jest-dom/vitest';

// jsdom에 없는 ResizeObserver 스텁 (워드클라우드 컨테이너 측정용)
if (typeof globalThis.ResizeObserver === 'undefined') {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
}
