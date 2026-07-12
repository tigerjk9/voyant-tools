# 💥 글눈 (Geulnun)

> **한국어 텍스트 형태소 기반 서버리스 연동형 분석 대시보드**
> 
> 🔗 **[https://geulnun.vercel.app](https://geulnun.vercel.app)** (데모 서비스 운영 중)

<p align="center">
  <img src="public/icons/icon-192.png" width="100" alt="글눈 로고" />
</p>

"학교가, 학교를, 학교에서... 기존의 텍스트 분석 도구는 왜 다 다른 단어로 집계할까요?"
**글눈**은 조사와 어미를 완전히 걷어내고, 한국어 형태소 알맹이만 골라내어 제대로 셉니다. [Voyant Tools](https://voyant-tools.org)의 5패널 연동식 탐색 UX를 계승하면서도, 한국어 문해 및 교육 환경에 완벽하게 맞춰 네오 브루탈리즘(Neo-Brutalism) 감성으로 재탄생한 무료 오픈소스 웹서비스입니다.

---

## ✨ 핵심 피처

### 🧠 100% Client-Side 형태소 분석 (`Kiwi WASM`)
- 브라우저 내부에서 [Kiwi 형태소 분석기](https://github.com/bab2min/Kiwi)가 직접 WASM으로 가동됩니다.
- 분석을 위해 외부 서버로 문장을 업로드하지 않습니다. 텍스트가 브라우저 밖으로 유출되지 않아 **완벽한 개인정보 보호(Privacy-First)**를 실현합니다. (E2E 테스트 상에서 분석 중 외부 네트워크 요청 0건 검증 완료).

### ⚡ 반응형 5패널 연동 대시보드
- **워드클라우드(Cirrus)**에서 단어를 클릭하는 순간, **빈도 추이(Trends)**, **용례 색인(Contexts/KWIC)**, **원문 리더(Reader)** 패널이 단 500ms 이내에 실시간 연동되어 갱신됩니다.
- **융합 음절 오프셋 하이라이팅**: "갔다(가/VV + 었/EP)"와 같은 한국어 고유의 축약/융합 음절도 형태소 범위 분석을 통해 원문에 정확하게 하이라이트 표시를 칠해줍니다.

### 📂 한국형 공문서 표준 .HWPX 파서 빌트인
- 단순 `.txt`, `.docx`, `.pdf` 파싱은 기본, ZIP+XML 구조의 한글 **HWPX 포맷을 완벽 지원**합니다.
- 특히 표(Table) 중심의 공문서 특성을 고려해, 표 셀 내부의 텍스트까지 재귀적으로 정밀 추출해 냅니다.
- Mammoth, PDF.js, JSZip 등 무거운 모듈은 **dynamic import()**로 설계되어 실제 문서를 올릴 때만 Lazy Loading 되므로 초기 웹 진입 속도를 극대화했습니다.

### 🔗 하이브리드 프로젝트 공유 & 오프라인 모드 (PWA)
- 작업 상태(코퍼스 텍스트 + 불용어/필터 설정 + 선택 단어)를 로컬 `.json` 파일로 저장하거나, 압축 후 단 한 줄의 **URL 해시 링크**로 뽑아내어 메신저로 간편하게 동료와 공유합니다.
- 서비스 워커를 통한 42MB 형태소 모델의 로컬 브라우저 캐싱으로 **2회차 진입부터 오프라인 상태에서도 1초 만에 구동**됩니다.

### 🎨 Neo-Brutalism & Pretendard
- 굵고 선명한 테두리, 하드 섀도우(Hard Shadow), 활기찬 원색 대비로 이루어진 **네오 브루탈리즘 테마**가 적용되어 텍스트 분석에 재미와 몰입감을 더합니다.
- 가장 가독성 높은 현대적 폰트인 **Pretendard 서체**를 기본 채택하여 한글 특유의 미려함과 균형을 살렸습니다.

---

## 🛠 아키텍처 흐름

```mermaid
graph TD
    Input[문서 입력 / Drag & Drop / HWPX / PDF] 
    --> Ingest[ingest 파서: dynamic import]
    --> Zod[zod 검증: 10MB / 50문서 제한]
    --> Worker[Web Worker: Kiwi WASM 청크 분석]
    --> Corpus[AnalyzedCorpus: 불변 데이터 생성]
    --> Zustand[Zustand 전역 상태 스토어]
    --> Panel[5개 대시보드 패널 동시 구독 및 연동]
```

---

## 🚀 개발 시작하기

### 1. 패키지 설치
```bash
npm install
```

### 2. 형태소 분석 모델 다운로드 (최초 1회)
```bash
npm run fetch-model
```
*Vite preview/dev 구동에 앞서 브라우저가 정적으로 내려받을 `sj.knlm` 등 형태소 사전 데이터(~42MB)를 `public/model/` 경로로 서빙할 수 있게 다운로드합니다.*

### 3. 로컬 개발 서버 기동
```bash
npm run dev
```
*`http://localhost:5173/`에서 힙하고 트렌디한 네오 브루탈리즘 글눈을 확인하세요!*

---

## 🧪 테스트 & 빌드 명령

| 명령 | 설명 |
| :--- | :--- |
| `npm test` | 비즈니스 로직 단위 테스트 실행 (`Vitest`) |
| `npm run test:e2e` | Playwright E2E 시나리오 및 성능/Long-Task 게이트 검증 |
| `npm run build` | TypeScript 타입 체크 + Production 번들 빌드 (`Vite`) |
| `npm run lint` | ESLint 코드 퀄리티 검사 |
| `npm run format` | Prettier 코드 포맷 정렬 |

---

## ⚠️ 라이선스 및 기술 고지

- **앱 코드**: MIT License
- **형태소 분석 엔진**: [Kiwi WASM](https://github.com/bab2min/Kiwi) (`kiwi-nlp`) — LGPL-2.1-or-later
- **kiwi-nlp 버전 고정 안내**: `kiwi-nlp` 패키지와 WASM 모델 파일은 마이너 버전이 일치해야 연동이 가능합니다. 현재 `0.21.0` 버전과 `v0.21.0 base` 모델로 고정되어 있으며, 사전 빌드 모델 호환에 대한 기록은 `docs/spike-kiwi.md`를 참고해 주세요.
- **예시 코퍼스**: 김유정 「동백꽃」(1936), 이효석 「메밀꽃 필 무렵」 등 사후 70년 경과 저작권 만료 문학 작품 및 공공저작물(제헌헌법) 활용.
