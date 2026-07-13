// Kiwi v0.21.0 base(knlm) 모델을 내려받아 public/model/에 배치한다.
// 사용: node scripts/fetch-model.mjs
// 주의: wasm(kiwi-nlp@0.21.0)과 모델의 마이너 버전이 일치해야 한다 — docs/spike-kiwi.md 참고.
import { createWriteStream, existsSync, mkdirSync, statSync, copyFileSync, rmSync } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';

const MODEL_VERSION = 'v0.21.0';
const MODEL_URL = `https://github.com/bab2min/Kiwi/releases/download/${MODEL_VERSION}/kiwi_model_${MODEL_VERSION}_base.tgz`;
// 최소 세트(knlm) — 합계 41.7MB
const REQUIRED_FILES = ['sj.morph', 'sj.knlm', 'combiningRule.txt', 'extract.mdl', 'default.dict'];

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const modelDir = path.join(root, 'public', 'model');

const missing = REQUIRED_FILES.filter((f) => !existsSync(path.join(modelDir, f)));
if (missing.length === 0) {
  console.log(`모델이 이미 있습니다: ${modelDir}`);
  process.exit(0);
}

console.log(`Kiwi 모델(${MODEL_VERSION} base) 다운로드 중… (~35MB)`);
const tmpDir = path.join(os.tmpdir(), `kiwi-model-${Date.now()}`);
mkdirSync(tmpDir, { recursive: true });
const tgzPath = path.join(tmpDir, 'model.tgz');

try {
  const res = await fetch(MODEL_URL, { redirect: 'follow' });
  if (!res.ok || !res.body) {
    throw new Error(`다운로드 실패: HTTP ${res.status} ${MODEL_URL}`);
  }
  await pipeline(Readable.fromWeb(res.body), createWriteStream(tgzPath));

  const tar = spawnSync('tar', ['-xzf', tgzPath, '-C', tmpDir], { stdio: 'inherit' });
  if (tar.status !== 0) {
    throw new Error('tar 압축 해제 실패 — tar CLI가 필요합니다 (Windows 10+/macOS/Linux 기본 포함)');
  }

  mkdirSync(modelDir, { recursive: true });
  for (const f of REQUIRED_FILES) {
    const src = path.join(tmpDir, 'base', f);
    if (!existsSync(src)) {
      throw new Error(`아카이브에 ${f} 이(가) 없습니다 — 모델 구성이 바뀌었는지 확인 필요`);
    }
    // rename이 아니라 copy — Vercel 빌드 머신은 os.tmpdir()과 작업 트리가 서로 다른
    // 파일시스템이라 renameSync가 EXDEV(cross-device link not permitted)로 죽는다.
    copyFileSync(src, path.join(modelDir, f));
    console.log(`  ${f} (${(statSync(path.join(modelDir, f)).size / 1048576).toFixed(2)}MB)`);
  }
  console.log(`완료: ${modelDir}`);
} finally {
  rmSync(tmpDir, { recursive: true, force: true });
}
