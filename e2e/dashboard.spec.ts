// MVP 게이트 e2e: 연동 시나리오(2-7) + 프라이버시(AC-7) + 첫 방문(2-8/AC-9) + 성능(2-9/AC-2)
import { test, expect, type Page } from '@playwright/test';

const PARA =
  '봄이 오면 산에 들에 진달래가 피고 마을 사람들은 저마다 바쁜 하루를 보낸다. ' +
  '학교에 가는 아이들과 밭에 나가는 어른들이 서로 인사를 나누며 지나간다. ' +
  '점순이는 동백꽃 그늘에 앉아 책을 읽고 있었고 바람은 시원하게 불어왔다. ';

function makeText(minWords: number): string {
  let text = '';
  while (text.split(/\s+/).length < minWords) text += PARA;
  return text;
}

async function waitForModelReady(page: Page) {
  await expect(page.getByTestId('model-ready')).toBeVisible({ timeout: 120_000 });
}

test('첫 방문(2-8, AC-9): 모델 준비 전에 데모 대시보드가 보인다', async ({ page }) => {
  await page.goto('/');
  // 데모 대시보드 + 안내 배너 (모델 로딩과 무관하게 3초 내)
  await expect(page.getByText(/예시 분석 결과/)).toBeVisible({ timeout: 3_000 });
  await expect(page.getByTestId('dashboard')).toBeVisible();
  // 데모 요약에 동백꽃 통계가 채워져 있다
  await expect(page.getByText('어휘 다양성(TTR)')).toBeVisible();
});

test('연동 시나리오(2-7, AC-4, AC-7): 붙여넣기 → 분석 → 워드클라우드 클릭 → 패널 연동', async ({
  page,
}) => {
  await page.goto('/');
  await waitForModelReady(page);

  // AC-7: 분석 시작 이후 외부 네트워크 요청 0건 감시
  const externalRequests: string[] = [];
  page.on('request', (req) => {
    const url = new URL(req.url());
    if (url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') {
      externalRequests.push(req.url());
    }
  });

  await page.getByRole('textbox', { name: '분석할 텍스트' }).fill(makeText(300));
  await page.getByRole('button', { name: '분석하기' }).click();

  // 사용자 분석으로 전환 (데모 배너 소멸)
  await expect(page.getByText(/예시 분석 결과/)).toBeHidden({ timeout: 30_000 });
  await expect(page.getByTestId('dashboard')).toBeVisible();

  // 워드클라우드에 단어가 배치됨 — '학교' 클릭
  const cloudWord = page.locator('.cloud-word', { hasText: '학교' }).first();
  await expect(cloudWord).toBeVisible({ timeout: 10_000 });
  const t0 = Date.now();
  await cloudWord.click();

  // 3개 패널 연동 갱신 (AC-4: 500ms 내)
  await expect(page.getByTestId('trends-chart')).toHaveAttribute('data-term', '학교');
  await expect(page.getByTestId('kwic-table')).toBeVisible();
  const firstMark = page.getByTestId('reader').locator('mark').first();
  await expect(firstMark).toBeVisible();
  const elapsed = Date.now() - t0;
  expect(elapsed, `패널 연동 갱신 ${elapsed}ms (AC-4 한도 500ms)`).toBeLessThanOrEqual(500);

  // KWIC 행 클릭 → 리더 스크롤 연동
  await page.getByTestId('kwic-table').locator('tbody tr').first().click();
  await expect(firstMark).toBeInViewport();

  // AC-7: 분석 과정 외부 요청 0건
  expect(externalRequests, `외부 요청 발생: ${externalRequests.join(', ')}`).toHaveLength(0);
});

test('성능 게이트(2-9, AC-2): 1만 어절 → 인터랙티브 대시보드 3초 이내', async ({ page }) => {
  await page.goto('/');
  await waitForModelReady(page);

  const text = makeText(10_000);
  await page.getByRole('textbox', { name: '분석할 텍스트' }).fill(text);

  const t0 = Date.now();
  await page.getByRole('button', { name: '분석하기' }).click();
  // 데모 → 사용자 코퍼스 전환 + 워드클라우드 배치 완료 = 인터랙티브
  await expect(page.getByText(/예시 분석 결과/)).toBeHidden({ timeout: 30_000 });
  await expect(page.locator('.cloud-word').first()).toBeVisible({ timeout: 30_000 });
  const elapsed = Date.now() - t0;

  // CI 기준 기기: 이 저장소의 개발 데스크톱 (docs/spike-kiwi.md §4 — 분석 2.5초 + 렌더 0.5초)
  expect(elapsed, `1만 어절 분석+렌더 ${elapsed}ms`).toBeLessThanOrEqual(3_000);
});

test('입력 한도(AC-5): 빈 텍스트는 분석 버튼이 비활성화된다', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: '분석하기' })).toBeDisabled();
});
