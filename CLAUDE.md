# 글눈 (geulnun) — 프로젝트 가이드

한국어 형태소 기반 텍스트 분석 웹서비스. Vite + React 19 + TS, Kiwi WASM(웹 워커), zustand.
계획서: `.omc/plans/korean-voyant-plan.md` · 기술 검증 기록: `docs/spike-kiwi.md` · 라이브: https://geulnun.vercel.app

## Commands

| 명령 | 설명 |
|---|---|
| `npm run dev` | 개발 서버 |
| `npm test` | vitest 단위 테스트 (커버리지 대상: analysis/, corpus/ — 80%+) |
| `npm run test:e2e` | Playwright e2e — **성능 게이트 포함 실행은 유휴 머신에서 `--workers=1` 필수** |
| `npm run build` | tsc -b + vite build |
| `npm run lint` | ESLint (flat config) |
| `npm run fetch-model` | Kiwi v0.21.0 모델 → public/model/ (최초 1회, ~35MB) |
| `node scripts/precompute-demo.mjs` | 데모 대시보드 JSON 재생성 (동백꽃) |
| `node scripts/fetch-samples.mjs` | 예시 코퍼스 4종 재수집 (위키문헌) |
| `node scripts/make-share-images.mjs` | 공유 이미지 생성 — `scripts/*-card.html`을 스크린샷해 `public/og-image.png`(1200x630, 카톡·페북), `public/insta-card.png`(1080x1080, 인스타). 카드 수정 시 재실행 후 **PNG도 함께 커밋** |
| `npx vercel deploy --prod --yes` | 수동 배포. **단, `main` 머지는 Vercel Git 연동으로 프로덕션에 자동 배포된다** — 보통 CLI를 쓸 일이 없다. 배포 확인은 `npx vercel ls geulnun` |

## 절대 규칙

- **kiwi-nlp(wasm)과 모델은 마이너 버전 일치 필수** — 현재 `0.21.0` + v0.21.0 base(knlm) 고정.
  불일치 시 build()가 숫자 예외로 즉사. 업그레이드 전 `docs/spike-kiwi.md` 호환성 표 갱신.
- 토큰은 **TokenTable(컬럼나 typed array)** 로 보관 — `AnalyzedDocument.tokens`에 객체 배열을
  넣지 말 것(30만 어절 GC 스파이크 재발). 테스트 픽스처는 `TokenTable.fromTokens()` 사용.
- 리더 하이라이트는 Kiwi `position/length` 범위 기반 — form 문자열 매칭 금지(융합 음절
  '갔다'→가+었 겹침, 'ᆸ니다' 자모 분해형).
- 워드클라우드는 폰트 로딩 게이트(`useFontsReady`) 통과 후에만 레이아웃 — 측정/렌더 폰트 동일.
- 워드클라우드 d3-cloud 설정 3종은 건드리지 말 것 — 모바일 프리즈·깜빡임의 원인이었다.
  `.random(시드 고정)`(빼면 재계산마다 딴 그림), `.timeInterval(12)`(기본값 Infinity는
  전체 배치를 한 틱에 끝내며 메인 스레드를 막음), 취소 시 `layout.stop()`(플래그만 두면
  이전 레이아웃이 계속 CPU를 태움). 크기·단어 수는 `planCloud`가 면적 예산으로 **먼저
  산술 계산**한다 — 예전처럼 폰트를 줄여가며 전체 레이아웃을 반복하지 말 것.
- 터치 대응 분기는 **캔버스 폭이 아니라 포인터 종류**(`pointer: coarse` / `useCoarsePointer`)로
  판정 — 데스크톱 3열 그리드의 클라우드 패널도 폭이 358px라 폭으로 가르면 데스크톱까지 걸린다.
- 계획서의 "탈락 0"은 **터치 한정으로 완화됨** — 폰에서 다 못 담으면 하위 빈도를 덜어내고
  "상위 N개만 표시"로 알린다(전부 하한 크기로 뭉개지면 크기=빈도 정보가 사라지므로).
  마우스 환경은 종전대로 요청 전량 표시.
- CSP: 문서는 엄격, 워커 자산(`/assets/analysis.worker-*`)에만 `unsafe-eval` 허용
  (Emscripten glue의 new Function). vercel.json 헤더 순서 유지(마지막 매치 우선).
- 분석 매치 옵션은 `Match.all` — 워커와 `scripts/precompute-demo.mjs` 동기화 유지.
- `og:image`는 **절대 URL 필수** — 카카오 크롤러는 상대 경로를 해석하지 못해 미리보기가
  통째로 안 뜬다. 도메인이 바뀌면 index.html의 og/twitter URL 4곳을 함께 고칠 것.
- 웹폰트는 `@font-face`(index.css)와 preload(index.html)가 **짝으로** 있어야 한다 —
  한쪽만 있으면 2MB를 받아놓고 시스템 폰트로 렌더한다(실제로 그 상태였음).

## 알려진 동작·함정

- 이 개발 머신: `fs.cpSync`가 exit 127로 즉사(파일 단위 복사로 우회), `npm run fetch-model`의
  `tar` 호출도 실패(모델은 수동 해제 필요), 성능 e2e는 외부 부하(Antigravity IDE 등) 시
  판정 불가, vite preview(4173) 잔존 시 Playwright가 옛 빌드 재사용.
- **Node 스크립트에서 `os.tmpdir()` → 작업 트리로 `renameSync` 금지** — Vercel 빌드 머신은
  `/tmp`와 `/vercel/path0`가 다른 파일시스템이라 `EXDEV`로 죽는다(배포가 4시간 조용히
  깨져 있었음). `copyFileSync` 사용.
- kiwi-nlp 배포물은 ESM 문법 + package.json type 미지정 → 순수 Node 직접 import 불가.
  Node 스크립트는 `node_modules/.cache/kiwi-esm`(type:module 복사본) 패턴 사용.
- 사전 계산 데모 JSON은 객체 배열 — 로딩 시 `TokenTable.fromTokens` 변환 필요.
- 모델/폰트는 gitignore — 새 환경은 `npm run fetch-model` (폰트는 public/fonts에 커밋됨).

## 파일 구조 (도메인별)

```
src/analysis/    순수 분석 계층 (tokenTable, stats, kwic, collocates, compare, worker/)
src/corpus/      입력·스토어 (corpusSchema, ingest/{txt,docx,hwpx,pdf}, CorpusInput, useCorpusStore)
src/panels/      5패널 (wordcloud, reader, trends, summary, contexts) + 탭(연어·비교)
src/share/       프로젝트 파일·URL 공유. 압축 출력 길이 3단계 — ≤8,000 조용히 공유 /
                 ≤60,000 링크는 주되 메신저 절단 경고 / 초과만 파일 유도.
                 (실측: Chromium·Firefox·WebKit 모두 10만 자 해시 왕복. 한국어는 어느
                 압축기든 1자당 ~1.3자라 압축기 교체는 무의미 — 상한선이 유일한 지렛대)
src/app/         셸 (App, DashboardLayout, ErrorStates, GuideSection)
e2e/             dashboard(연동·성능), stress(30만 어절), phase4(공유·SW·axe),
                 mobile(Pixel 5 프로젝트 — 워드클라우드 안정성·터치 타깃)
```
