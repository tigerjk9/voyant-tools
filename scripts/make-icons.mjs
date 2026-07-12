// PWA 아이콘 생성 (4-2) — Playwright chromium으로 글리프를 렌더해 PNG 저장
// 사용: node scripts/make-icons.mjs
import { chromium } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

const html = (size) => `<!doctype html><html><body style="margin:0">
<div style="width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;
  background:linear-gradient(135deg,#1f6feb,#0d419d);border-radius:${Math.round(size * 0.18)}px;">
  <span style="font-family:'Malgun Gothic',sans-serif;font-weight:700;color:#fff;
    font-size:${Math.round(size * 0.42)}px;letter-spacing:-0.02em;">글눈</span>
</div></body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage();
for (const size of [192, 512]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(html(size));
  const el = page.locator('div').first();
  await el.screenshot({ path: path.join(outDir, `icon-${size}.png`), omitBackground: true });
  console.log(`icon-${size}.png 생성`);
}
await browser.close();
