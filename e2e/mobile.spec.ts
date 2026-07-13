// 모바일 e2e — 좁은 폭·터치 입력에서의 워드클라우드 안정성 (Pixel 5 프로젝트)
// 데모 대시보드만 쓰므로 Kiwi 모델 로딩이 필요 없다.
import { test, expect, type Page } from '@playwright/test';

/** 단어의 정체성 = 텍스트 + 배치 + 크기. 재배치 여부를 이걸로 판정한다. */
async function cloudSnapshot(page: Page): Promise<string[]> {
  return page.$$eval('.cloud-word', (els) =>
    els
      .map(
        (el) =>
          `${el.getAttribute('aria-label')}|${el.getAttribute('transform')}|${
            (el as SVGTextElement).style.fontSize
          }`,
      )
      .sort(),
  );
}

async function waitForCloud(page: Page) {
  await expect(page.locator('.cloud-word').first()).toBeVisible({ timeout: 15_000 });
  // 배치가 멎을 때까지 (리사이즈 정착 120ms + 레이아웃)
  await page.waitForTimeout(800);
}

test('워드클라우드가 모바일 캔버스 안에 전부 들어간다', async ({ page }) => {
  await page.goto('/');
  await waitForCloud(page);

  const words = page.locator('.cloud-word');
  expect(await words.count()).toBeGreaterThanOrEqual(8);

  // 모든 단어가 SVG 경계 안에 있어야 한다 — 잘려 나간 글자가 "불안정"의 정체였다
  const overflow = await page.evaluate(() => {
    const svg = document.querySelector('.wordcloud-container svg');
    if (!svg) return ['svg 없음'];
    const box = svg.getBoundingClientRect();
    const bad: string[] = [];
    for (const el of document.querySelectorAll('.cloud-word')) {
      const r = el.getBoundingClientRect();
      if (
        r.left < box.left - 2 ||
        r.right > box.right + 2 ||
        r.top < box.top - 2 ||
        r.bottom > box.bottom + 2
      ) {
        bad.push(`${el.getAttribute('aria-label')}`);
      }
    }
    return bad;
  });
  expect(overflow).toEqual([]);
});

test('회전 후 돌아오면 같은 구름 — 배치가 결정적이다', async ({ page }) => {
  await page.goto('/');
  await waitForCloud(page);
  const before = await cloudSnapshot(page);
  expect(before.length).toBeGreaterThan(0);

  // 가로 → 세로 복귀 (실제 재배치를 강제한다)
  await page.setViewportSize({ width: 851, height: 393 });
  await page.waitForTimeout(900);
  await page.setViewportSize({ width: 393, height: 851 });
  await page.waitForTimeout(900);

  // 같은 컨테이너 크기 → 같은 시드 → 같은 배치. 예전엔 Math.random()이라 매번 딴 그림이었다.
  expect(await cloudSnapshot(page)).toEqual(before);
});

test('URL바 여닫힘 수준의 높이 변화로는 재배치하지 않는다', async ({ page }) => {
  await page.goto('/');
  await waitForCloud(page);
  const before = await cloudSnapshot(page);

  // 모바일 브라우저 주소창이 접히며 뷰포트가 60px 자라는 상황
  await page.setViewportSize({ width: 393, height: 911 });
  await page.waitForTimeout(900);

  expect(await cloudSnapshot(page)).toEqual(before);
});

test('단어를 탭하면 다른 패널이 연동된다', async ({ page }) => {
  await page.goto('/');
  await waitForCloud(page);

  const word = page.locator('.cloud-word').first();
  const label = await word.getAttribute('aria-label');
  const term = label!.split(' ')[0];

  await word.tap();

  await expect(word).toHaveClass(/is-selected/);
  await expect(page.getByTestId('trends-chart')).toHaveAttribute('data-term', term);
});

test('페이지가 가로로 넘치지 않는다', async ({ page }) => {
  await page.goto('/');
  await waitForCloud(page);

  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1);
});

test('공유 알림이 떠도 레이아웃이 무너지지 않고 버튼은 누를 수 있다', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await waitForCloud(page);

  await page.getByRole('button', { name: '링크 공유' }).click();
  const notice = page.locator('.share-notice');
  await expect(notice).toBeVisible();

  // 알림 안의 모든 버튼(파일 저장·닫기)이 손가락으로 누를 수 있는 크기
  for (const btn of await notice.locator('button').all()) {
    const box = await btn.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }

  // 배너가 추가돼도 가로로 넘치지 않는다
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1);
});

test('만든이 표기가 모바일에서도 보인다', async ({ page }) => {
  await page.goto('/');
  const footer = page.locator('.app-footer');
  await expect(footer).toContainText('대전광역시교육청 AI 디지털 교육지원단');
  await expect(footer).toContainText('교사 김진관');
});

test('터치 타깃이 44px 이상이다 (WCAG 2.5.5)', async ({ page }) => {
  await page.goto('/');
  await waitForCloud(page);

  for (const target of [
    page.getByRole('button', { name: 'PNG' }).first(),
    page.getByLabel('표시 단어 수').first(),
  ]) {
    const box = await target.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }
});
