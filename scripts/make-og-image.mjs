// scripts/og-card.html → public/og-image.png (1200x630)
// 사용: node scripts/make-og-image.mjs
// OG 카드 문구·디자인을 바꿨다면 이 스크립트를 다시 돌려 PNG를 갱신하고 함께 커밋한다.
import { chromium } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { statSync } from 'node:fs';

const WIDTH = 1200;
const HEIGHT = 630; // OG 표준 1.91:1 — 카카오톡 대형 미리보기 최소치(800x400)도 만족

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, 'scripts', 'og-card.html');
const out = path.join(root, 'public', 'og-image.png');

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
await page.goto(pathToFileURL(source).href, { waitUntil: 'load' });
// 웹폰트가 실제로 올라온 뒤에 찍는다 — 안 그러면 시스템 폰트로 굳은 PNG가 커밋된다
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: out, clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT } });
await browser.close();

console.log(`완료: ${out} (${WIDTH}x${HEIGHT}, ${(statSync(out).size / 1024).toFixed(0)}KB)`);
