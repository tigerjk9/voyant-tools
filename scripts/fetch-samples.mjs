// 예시 코퍼스 수집 (3-3): 위키문헌에서 퍼블릭 도메인/공공저작물 텍스트를 받아
// public/samples/*.txt 로 저장한다. 라이선스·출처는 src/samples/manifest.ts에 명기.
// 사용: node scripts/fetch-samples.mjs
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'public', 'samples');
fs.mkdirSync(outDir, { recursive: true });

const API = 'https://ko.wikisource.org/w/api.php';

async function fetchExtract(title) {
  const url = `${API}?action=query&titles=${encodeURIComponent(title)}&prop=extracts&explaintext=1&format=json`;
  const res = await fetch(url, { headers: { 'User-Agent': 'geulnun-sample-fetcher' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${title}`);
  const json = await res.json();
  const page = Object.values(json.query.pages)[0];
  if (!page || page.missing !== undefined || !page.extract) {
    throw new Error(`문서 없음 또는 빈 본문: ${title}`);
  }
  return page.extract;
}

/** extract가 비는 문서(div 래핑 등)용: 위키텍스트를 받아 마크업을 벗겨낸다 */
async function fetchWikitextPlain(title) {
  const url = `${API}?action=parse&page=${encodeURIComponent(title)}&prop=wikitext&format=json`;
  const res = await fetch(url, { headers: { 'User-Agent': 'geulnun-sample-fetcher' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${title}`);
  const json = await res.json();
  let w = json.parse.wikitext['*'];
  // 템플릿 제거 — {{PAGENAME}} 같은 중첩이 있으므로 안쪽부터 반복
  while (/\{\{[^{}]*\}\}/.test(w)) {
    w = w.replace(/\{\{[^{}]*\}\}/g, '');
  }
  w = w.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1'); // 위키링크
  w = w.replace(/<[^>]+>/g, ''); // HTML 태그
  w = w.replace(/'''?/g, ''); // 굵게/기울임
  w = w.replace(/^[=\s]*==.*==\s*$/gm, ''); // 절 제목
  return w.replace(/\n{3,}/g, '\n\n').trim();
}

/** 위키문헌 부록 절(라이선스 등) 제거 */
function stripAppendix(text) {
  return text
    .replace(/==\s*(라이선스|저작권|주석|각주|같이 보기)\s*==[\s\S]*$/m, '')
    .trim();
}

/** "== 절이름 ==" 섹션에서 특정 절만 추출 */
function extractSection(text, sectionName) {
  const re = new RegExp(`==\\s*${sectionName}\\s*==\\n([\\s\\S]*?)(?=\\n==[^=]|$)`);
  const m = text.match(re);
  if (!m) throw new Error(`섹션 "${sectionName}" 없음`);
  return m[1].trim();
}

const SAMPLES = [
  {
    file: 'memilkkot.txt',
    title: '메밀꽃 필 무렵',
    transform: stripAppendix,
  },
  {
    file: 'jeheon-heonbeop.txt',
    title: '대한민국헌법 (제1호)',
    transform: stripAppendix,
  },
  {
    file: 'samil-declaration.txt',
    title: '3·1독립선언서',
    // 원문(국한문혼용)은 Kiwi 분석 불가 — 현대어 절만 사용 (계획서 2.10)
    transform: (t) => extractSection(stripAppendix(t), '현대어'),
  },
  {
    file: 'inaugural-19th.txt',
    title: '제19대 대한민국 대통령 취임사',
    // extract API가 div 래핑 때문에 빈 값을 주므로 위키텍스트 경로 사용
    useWikitext: true,
    transform: stripAppendix,
  },
];

for (const s of SAMPLES) {
  const raw = s.useWikitext ? await fetchWikitextPlain(s.title) : await fetchExtract(s.title);
  const text = s.transform(raw);
  if (text.length < 500) throw new Error(`본문이 비정상적으로 짧음(${text.length}자): ${s.title}`);
  fs.writeFileSync(path.join(outDir, s.file), text, 'utf8');
  console.log(`${s.file}: ${text.length.toLocaleString()}자 — ${s.title}`);
}

// 동백꽃은 데모 코퍼스와 공용 (public/demo/dongbaekkot.txt)
console.log('완료. 동백꽃은 public/demo/dongbaekkot.txt 재사용.');
