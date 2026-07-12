<div align="center">

<img src="public/icons/icon-192.png" width="88" alt="글눈 로고" />

# 글눈 · Geulnun

**한국어 형태소 기반 텍스트 분석 대시보드 — 브라우저 안에서, 서버 없이.**

[**geulnun.vercel.app →**](https://geulnun.vercel.app)

<img alt="React 19" src="https://img.shields.io/badge/React-19-000?style=flat-square&logo=react&logoColor=61DAFB" />
<img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.9-000?style=flat-square&logo=typescript&logoColor=3178C6" />
<img alt="Vite" src="https://img.shields.io/badge/Vite-8-000?style=flat-square&logo=vite&logoColor=FFD62E" />
<img alt="Kiwi WASM" src="https://img.shields.io/badge/Kiwi_WASM-0.21.0-000?style=flat-square" />
<img alt="License MIT" src="https://img.shields.io/badge/License-MIT-000?style=flat-square" />

</div>

---

## 왜 만들었나

`학교가` · `학교를` · `학교에서` — 영어권 텍스트 분석 도구에 한국어를 넣으면 이 셋을 **서로 다른 단어 셋**으로 셉니다. 조사와 어미가 붙어 있으니까요.

글눈은 [Kiwi 형태소 분석기](https://github.com/bab2min/Kiwi)로 조사·어미를 걷어내고 **알맹이만** 셉니다.

| 입력 문장 | 일반 도구가 세는 것 | 글눈이 세는 것 |
| :--- | :--- | :--- |
| 학교가 좋다 / 학교를 갔다 / 학교에서 만났다 | `학교가` 1 · `학교를` 1 · `학교에서` 1 | **`학교` 3** |
| 갔다 | `갔다` (한 덩어리) | `가`(VV) + `었`(EP) + `다`(EF) |

[Voyant Tools](https://voyant-tools.org)의 5패널 연동 탐색 UX를 계승하되, 한국어 교육·문해 환경에 맞춰 다시 만든 **무료 오픈소스** 웹서비스입니다.

---

## 핵심 기능

**🧠 100% 클라이언트 사이드 분석**
Kiwi 형태소 분석기가 WASM으로 **브라우저 안에서** 직접 돕니다. 문장이 서버로 나가지 않습니다. (e2e에서 분석 중 외부 네트워크 요청 0건을 게이트로 검증)

**⚡ 5패널 실시간 연동**
워드클라우드에서 단어를 클릭하면 **빈도 추이 · 용례 색인(KWIC) · 원문 리더 · 요약**이 한 번에 따라옵니다. 연동 갱신은 500ms 게이트로 테스트에 묶여 있습니다. 연어(collocates)·문서 비교는 별도 탭.

**🔍 융합 음절까지 정확한 하이라이트**
`갔다`(가+었+다), `ᆸ니다` 같은 축약·자모 분해형도 형태소의 **원문 위치(offset) 범위**로 짚어 리더에 칠합니다. 문자열 매칭으로는 불가능한 부분입니다.

**📂 HWPX·PDF·DOCX 빌트인 파서**
한글 공문서 표준 **HWPX(ZIP+XML)** 를 표 셀 내부까지 재귀적으로 추출합니다. `.txt` `.docx` `.pdf` 도 지원. 무거운 파서(Mammoth·PDF.js·JSZip)는 **dynamic import**로 파일을 올릴 때만 로드해 초기 진입을 가볍게 유지합니다.

**🚀 30만 어절도 UI가 안 멈춤**
토큰을 객체 배열이 아닌 **컬럼나 typed array(TokenTable)** 로 보관하고, 분석은 웹 워커에서 청크 단위로 돌립니다. 스트레스 테스트는 30만 어절 완주 + 메인 스레드 Long Task 100ms 게이트를 기준으로 잡혀 있습니다.

**🔗 공유 & 오프라인(PWA)**
코퍼스·불용어·필터·선택 단어까지 담긴 작업 상태를 `.json` 프로젝트 파일로 저장하거나, 압축해 **URL 링크 한 줄**로 공유합니다. 형태소 모델은 서비스 워커가 캐시해 **2회차부터는 오프라인에서도** 뜹니다.

**🎨 네오 브루탈리즘 UI**
굵은 테두리와 하드 섀도우, 원색 대비. 워드마크는 음절 타일 + `Geulnun` 뱃지로 짰고, 본문은 **Pretendard**를 씁니다.

---

## 5초 만에 써보기

설치 없이 [**geulnun.vercel.app**](https://geulnun.vercel.app)에서 **데모 대시보드**를 누르면 김유정 「동백꽃」(1936) 사전 분석 결과가 **모델 다운로드 없이 즉시** 뜹니다. 감을 잡은 뒤 내 문서를 올리면 됩니다.

내장 예시 코퍼스 4종 (모두 퍼블릭 도메인 · 위키문헌 수집):

- 이효석 「메밀꽃 필 무렵」
- 제헌헌법 (대한민국헌법 제1호)
- 3·1 독립선언서
- 제19대 대통령 취임사

---

## 아키텍처

```mermaid
graph TD
    Input[문서 입력 · Drag & Drop · HWPX/PDF/DOCX/TXT]
    --> Ingest[ingest 파서 · dynamic import]
    --> Zod[zod 검증 · 10MB / 50문서 제한]
    --> Worker[Web Worker · Kiwi WASM 청크 분석]
    --> Table[TokenTable · 컬럼나 typed array]
    --> Store[zustand 전역 스토어]
    --> Panel[5패널 동시 구독 · 실시간 연동]
```

```
src/analysis/   순수 분석 계층 (tokenTable · stats · kwic · collocates · compare · worker)
src/corpus/     입력·스토어 (ingest: txt/docx/hwpx/pdf · zod 스키마 · zustand)
src/panels/     5패널 (wordcloud · reader · trends · summary · contexts) + 연어·비교 탭
src/share/      프로젝트 파일 · URL 공유 (lz-string 압축)
src/app/        셸 (App · DashboardLayout · GuideSection)
e2e/            dashboard(연동·성능) · stress(30만 어절) · phase4(공유·SW·axe)
```

---

## 시작하기

```bash
npm install
npm run fetch-model   # 최초 1회 — Kiwi v0.21.0 모델 (다운로드 ~35MB, 압축 해제 ~42MB)
npm run dev           # http://localhost:5173
```

> `fetch-model`은 `public/model/`에 형태소 사전(`sj.knlm` 등)을 내려받습니다. 모델은 gitignore 대상이라 **새 환경에서는 반드시 한 번 실행**해야 합니다.

### 명령어

| 명령 | 설명 |
| :--- | :--- |
| `npm run dev` | 개발 서버 |
| `npm run build` | 타입 체크(`tsc -b`) + 프로덕션 번들 |
| `npm test` | 단위 테스트 (Vitest — `analysis/`, `corpus/` 커버리지 80%+) |
| `npm run test:e2e` | Playwright e2e — 연동·성능·스트레스·접근성 |
| `npm run lint` | ESLint (flat config) |
| `npm run format` | Prettier |
| `npm run fetch-model` | Kiwi 모델 내려받기 |
| `node scripts/fetch-samples.mjs` | 예시 코퍼스 4종 재수집 |
| `node scripts/precompute-demo.mjs` | 데모 대시보드 JSON 재생성 |

> 성능 e2e(30만 어절 Long Task 게이트)는 다른 부하가 없는 유휴 머신에서 `--workers=1`로 돌려야 판정이 유효합니다.

---

## 라이선스 · 기술 고지

- **앱 코드** — MIT License
- **형태소 분석 엔진** — [Kiwi](https://github.com/bab2min/Kiwi) (`kiwi-nlp`) · LGPL-2.1-or-later
- **버전 고정** — `kiwi-nlp`와 모델은 **마이너 버전이 일치해야** 합니다. 현재 `0.21.0` + `v0.21.0 base(knlm)` 고정. 호환성 기록은 [`docs/spike-kiwi.md`](docs/spike-kiwi.md) 참고.
- **예시 코퍼스** — 저작권 만료 문학(김유정 「동백꽃」, 이효석 「메밀꽃 필 무렵」)과 공공저작물(제헌헌법·3·1 독립선언서·대통령 취임사).
