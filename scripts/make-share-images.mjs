// 공유용 이미지 생성 — HTML 카드를 스크린샷해 PNG로 굽는다 (이미지 편집기 불필요).
// 사용: node scripts/make-share-images.mjs
// 문구·디자인을 바꿨다면 이 스크립트를 다시 돌리고 생성된 PNG도 함께 커밋한다.
import { chromium } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { statSync } from 'node:fs';

const CARDS = [
  // OG 표준 1.91:1 — 카카오톡 대형 미리보기 최소치(800x400)도 만족
  { html: 'og-card.html', out: 'og-image.png', width: 1200, height: 630 },
  // 인스타그램 피드 정사각
  { html: 'insta-card.html', out: 'insta-card.png', width: 1080, height: 1080 },
];

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const browser = await chromium.launch();

for (const card of CARDS) {
  const source = path.join(root, 'scripts', card.html);
  const out = path.join(root, 'public', card.out);
  const page = await browser.newPage({
    viewport: { width: card.width, height: card.height },
  });
  await page.goto(pathToFileURL(source).href, { waitUntil: 'load' });
  // 웹폰트가 실제로 올라온 뒤에 찍는다 — 안 그러면 시스템 폰트로 굳은 PNG가 커밋된다
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: out,
    clip: { x: 0, y: 0, width: card.width, height: card.height },
  });
  await page.close();
  console.log(
    `  ${card.out} (${card.width}x${card.height}, ${(statSync(out).size / 1024).toFixed(0)}KB)`,
  );
}

await browser.close();
console.log('완료: public/');
