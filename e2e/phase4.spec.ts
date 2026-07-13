// Phase 4 e2e: 프로젝트 파일 재현(AC-8), URL 공유 진입, SW 모델 캐시(4-2), 접근성(4-5)
import { readFileSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import LZString from 'lz-string';

const TEXT =
  '봄이 오면 산에 들에 진달래가 피고 마을 사람들은 저마다 바쁜 하루를 보낸다. ' +
  '학교에 가는 아이들과 밭에 나가는 어른들이 서로 인사를 나누며 지나간다. '.repeat(5);

async function waitForModelReady(page: Page) {
  await expect(page.getByTestId('model-ready')).toBeVisible({ timeout: 120_000 });
}

test('프로젝트 파일 내보내기 → 가져오기 재현 (4-1 ①, AC-8)', async ({ page }) => {
  await page.goto('/');
  await waitForModelReady(page);
  await page.getByRole('textbox', { name: '분석할 텍스트' }).fill(TEXT);
  await page.getByRole('button', { name: '분석하기' }).click();
  await expect(page.getByText(/예시 분석 결과/)).toBeHidden({ timeout: 30_000 });

  // 단어 선택 후 저장 — 선택 상태까지 재현되는지 확인
  await page.locator('.cloud-word', { hasText: '학교' }).first().click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: '프로젝트 저장' }).click();
  const download = await downloadPromise;
  const savedPath = await download.path();

  // 새 세션에서 가져오기
  await page.goto('/');
  await waitForModelReady(page);
  await page.locator('.file-label-inline input[type=file]').setInputFiles(savedPath);
  await expect(page.getByText(/예시 분석 결과/)).toBeHidden({ timeout: 30_000 });
  await expect(page.getByTestId('dashboard')).toBeVisible();
  // 동일 대시보드 재현: 선택 단어가 추이 패널에 복원됨
  await expect(page.getByTestId('trends-chart')).toHaveAttribute('data-term', '학교', {
    timeout: 15_000,
  });
});

test('공유 URL(#d=...)로 진입하면 데모 대신 공유 프로젝트를 연다 (4-1 ②)', async ({ page }) => {
  const project = {
    app: 'geulnun',
    version: 1,
    documents: [{ id: 'share-1', title: '공유 문서', text: '학교가 학교를 학교에서 좋다' }],
    settings: { filterMode: 'content', stopwords: [], topN: 50, selectedTerm: null },
  };
  const hash = `#d=${LZString.compressToEncodedURIComponent(JSON.stringify(project))}`;
  await page.goto(`/${hash}`);
  await waitForModelReady(page);
  await expect(page.getByTestId('dashboard')).toBeVisible({ timeout: 30_000 });
  // 데모 배너 없이 공유 문서가 분석됨
  await expect(page.getByText(/예시 분석 결과/)).toBeHidden();
  await expect(page.locator('.cloud-word', { hasText: '학교' }).first()).toBeVisible({
    timeout: 15_000,
  });
});

test('장문(8천 자 실제 코퍼스)도 링크로 공유된다 — 예전 8,000자 게이트는 이 분량을 전부 차단했다', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const long = readFileSync('public/samples/memilkkot.txt', 'utf8');
  expect(long.length).toBeGreaterThan(8_000); // 교실에서 쓰는 전형적 분량

  await page.goto('/');
  await waitForModelReady(page);
  await page.getByRole('textbox', { name: '분석할 텍스트' }).fill(long);
  await page.getByRole('button', { name: '분석하기' }).click();
  await expect(page.getByText(/예시 분석 결과/)).toBeHidden({ timeout: 30_000 });

  await page.getByRole('button', { name: '링크 공유' }).click();

  // 예전엔 여기서 "링크에 담을 수 없습니다"로 끝났다. 이제는 링크가 나온다.
  await expect(page.getByText(/담기 어렵습니다/)).toBeHidden();
  const url = await page.evaluate(() => navigator.clipboard.readText());
  expect(url).toContain('#d=');

  // 길이가 안전선(8,000)을 넘으므로 메신저 절단 경고는 함께 뜬다 (차단이 아니라 경고)
  await expect(page.locator('.share-notice--warn')).toBeVisible();

  // 그 링크가 실제로 열리고 원문이 복원된다
  await page.goto(url);
  await waitForModelReady(page);
  await expect(page.getByTestId('dashboard')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/예시 분석 결과/)).toBeHidden();
  await expect(page.locator('.cloud-word').first()).toBeVisible({ timeout: 15_000 });
});

test('공유 미리보기(OG): 절대 URL + 1200x630 이미지가 실제로 열린다', async ({ page, request }) => {
  await page.goto('/');
  const meta = (prop: string) =>
    page.locator(`meta[property="${prop}"]`).getAttribute('content');

  // 카카오 크롤러는 상대 경로 og:image를 해석하지 못해 미리보기가 통째로 뜨지 않는다
  const image = await meta('og:image');
  expect(image).toMatch(/^https:\/\//);
  expect(await meta('og:url')).toMatch(/^https:\/\//);
  expect(await meta('og:title')).toBeTruthy();
  expect(await meta('og:description')).toBeTruthy();
  expect(await page.locator('meta[name="twitter:card"]').getAttribute('content')).toBe(
    'summary_large_image',
  );

  // 이미지가 실제로 배포물에 있고 선언한 크기와 일치하는지 (PNG IHDR 직접 확인)
  const res = await request.get(new URL(image!).pathname);
  expect(res.status()).toBe(200);
  const png = await res.body();
  expect(png.readUInt32BE(16)).toBe(1200);
  expect(png.readUInt32BE(20)).toBe(630);
  expect(await meta('og:image:width')).toBe('1200');
  expect(await meta('og:image:height')).toBe('630');
});

test('Pretendard 웹폰트가 실제로 적용된다 (preload만 하고 @font-face가 없던 버그)', async ({
  page,
}) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.fonts.check('700 32px Pretendard'))).toBe(true);
});

test('만든이 표기가 푸터에 보인다', async ({ page }) => {
  await page.goto('/');
  const footer = page.locator('.app-footer');
  await expect(footer).toContainText('대전광역시교육청 AI 디지털 교육지원단');
  await expect(footer).toContainText('교사 김진관');
});

test('서비스 워커: 2회차 방문 시 모델이 캐시에서 제공된다 (4-2)', async ({ page }) => {
  await page.goto('/');
  await waitForModelReady(page); // 1회차: 네트워크 다운로드 + SW 설치
  // SW 활성화 대기
  await page.evaluate(() => navigator.serviceWorker?.ready);

  const modelResponses: { url: string; fromSw: boolean }[] = [];
  page.on('response', (res) => {
    if (res.url().includes('/model/')) {
      modelResponses.push({ url: res.url(), fromSw: res.fromServiceWorker() });
    }
  });
  await page.reload();
  await waitForModelReady(page); // 2회차
  expect(modelResponses.length).toBeGreaterThan(0);
  const notFromSw = modelResponses.filter((r) => !r.fromSw);
  expect(notFromSw, `SW 캐시 미적중: ${notFromSw.map((r) => r.url).join(', ')}`).toHaveLength(0);
});

test('접근성: axe 심각(serious/critical) 위반 0건 (4-5)', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('dashboard')).toBeVisible({ timeout: 15_000 }); // 데모 대시보드
  const results = await new AxeBuilder({ page }).analyze();
  const severe = results.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical',
  );
  expect(
    severe,
    severe.map((v) => `${v.id}: ${v.nodes.length}곳 — ${v.help}`).join('\n'),
  ).toHaveLength(0);
});
