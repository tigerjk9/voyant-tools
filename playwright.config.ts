import { defineConfig, devices } from '@playwright/test';

// E2E suite. Runs against the Vite preview build so tests exercise the
// production bundle (WASM worker, model loading, etc.).
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      testIgnore: /mobile\.spec\.ts/,
    },
    {
      // Pixel 5 = chromium 기반(webkit 미설치 환경에서도 동작) + hasTouch/isMobile →
      // pointer:coarse 미디어쿼리와 탭 이벤트가 실제로 평가된다.
      name: 'mobile',
      use: { ...devices['Pixel 5'] },
      testMatch: /mobile\.spec\.ts/,
    },
  ],
  webServer: {
    command: 'npm run build && npm run preview',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
