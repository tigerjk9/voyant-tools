// 데모 코퍼스(동백꽃) 사전 분석 → public/demo/demo-analysis.json (2-8, AC-9)
// 모델 다운로드 중 보여줄 대시보드의 데이터를 빌드 타임에 만들어 둔다.
// 사용: npm run fetch-model 후 node scripts/precompute-demo.mjs
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const modelDir = path.join(root, 'public', 'model');
const demoTxt = path.join(root, 'public', 'demo', 'dongbaekkot.txt');
const outJson = path.join(root, 'public', 'demo', 'demo-analysis.json');

// kiwi-nlp 배포물은 ESM 문법이지만 package.json에 type:module이 없어 순수 Node에서
// 직접 import할 수 없다 → 프로젝트 캐시 디렉터리에 복사 + type:module 부여 (docs/spike-kiwi.md §5)
// node_modules/.cache/kiwi-esm 은 다른 스크립트(스모크 등)도 재사용하므로 남겨둔다
const tmp = path.join(root, 'node_modules', '.cache', 'kiwi-esm');
fs.rmSync(tmp, { recursive: true, force: true });
// fs.cpSync가 일부 Windows 환경에서 비정상 종료(exit 127)해 파일 단위로 복사한다
function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(s, d);
    } else {
      fs.copyFileSync(s, d);
    }
  }
}
copyDir(path.join(root, 'node_modules', 'kiwi-nlp', 'dist'), tmp);
fs.writeFileSync(path.join(tmp, 'package.json'), '{"type":"module"}');

try {
  const { KiwiBuilder, Match } = await import(pathToFileURL(path.join(tmp, 'index.js')).href);
  const builder = await KiwiBuilder.create(path.join(tmp, 'kiwi-wasm.wasm'));

  const modelFiles = {};
  for (const f of ['sj.morph', 'sj.knlm', 'combiningRule.txt', 'extract.mdl', 'default.dict']) {
    modelFiles[f] = fs.readFileSync(path.join(modelDir, f));
  }
  const kiwi = await builder.build({
    modelFiles,
    modelType: 'knlm',
    loadTypoDict: false,
    loadMultiDict: false,
  });

  const text = fs.readFileSync(demoTxt, 'utf8');
  // 분석 워커와 동일한 매치 옵션 (analysis.worker.ts ANALYZE_MATCH)
  const raw = kiwi.tokenize(text, Match.all);

  // src/analysis/tokenize.ts 의 baseTag/displayForm과 동일한 규칙 (동기화 유지)
  const PREDICATE = new Set(['VV', 'VA', 'VX', 'VCN']);
  const tokens = raw.map((t) => {
    const dash = t.tag.indexOf('-');
    const tag = dash === -1 ? t.tag : t.tag.slice(0, dash);
    return {
      form: PREDICATE.has(tag) ? `${t.str}다` : t.str,
      tag,
      position: t.position,
      length: t.length,
    };
  });

  const corpus = {
    documents: [
      {
        id: 'demo-dongbaekkot',
        title: '동백꽃 — 김유정 (1936, 퍼블릭 도메인)',
        text,
        tokens,
      },
    ],
    modelVersion: `kiwi ${builder.version()} / model v0.21.0 (precomputed)`,
  };
  fs.writeFileSync(outJson, JSON.stringify(corpus));
  console.log(`완료: ${outJson} (토큰 ${tokens.length}개, ${(fs.statSync(outJson).size / 1024).toFixed(0)}KB)`);
} catch (error) {
  fs.rmSync(tmp, { recursive: true, force: true });
  throw error;
}
