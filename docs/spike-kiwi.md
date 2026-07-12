# Phase 0-2 스파이크 기록 — kiwi-nlp 검증

> 실행일: 2026-07-12 · 환경: Node.js v22.20.0 (V8 — Chrome 동급), Windows 11 데스크톱
> 결론: **게이트 통과 (조건부)** — 채택 조합은 `kiwi-nlp@0.21.0` + Kiwi v0.21.0 base(knlm) 모델.
> 계획서(2.3, R1) 대비 두 가지 편차 있음: ① 모델 크기 16MB → **41.7MB(전송 ~27MB)**, ② 1만 어절 분석 2초 버짓 → **웜업 후 2.1~2.4초**. 상세는 아래.

## 1. 버전 호환성 (핵심 발견)

**wasm 바이너리와 모델 파일은 마이너 버전이 일치해야 한다.** 불일치 시 `builder.build()`가
숫자 예외(C++ 예외 포인터)를 던지며 실패한다.

| wasm | 모델 | 결과 |
|---|---|---|
| 0.23.0 | v0.21.0 base (knlm) | ❌ build 예외 |
| 0.22.1 | v0.21.0 base (knlm) | ❌ build 예외 |
| 0.23.0 | v0.23.2 base (cong) | ✅ (단, cong.mdl 75MB — 웹 배포 불가) |
| **0.21.0** | **v0.21.0 base (knlm)** | ✅ **채택** |

- 0.22.x부터 기본 모델이 cong 계열(75MB+)로 전환되어 웹 배포용 소형 모델이 사라짐.
  → npm `kiwi-nlp`는 **0.21.0으로 고정**(`package.json`에 exact pin). 업그레이드 시 모델 재검증 필수.
- 모델 출처: https://github.com/bab2min/Kiwi/releases/download/v0.21.0/kiwi_model_v0.21.0_base.tgz

## 2. 모델 파일 구성과 크기

최소 세트(5파일, `modelType: 'knlm'`, `loadTypoDict: false`, `loadMultiDict: false`):

| 파일 | 원본 | gzip -9 |
|---|---|---|
| sj.knlm | 34.74MB | ~25.7MB (74%) |
| sj.morph | 3.68MB | ~0.9MB (25%) |
| default.dict | 3.26MB | ~0.8MB (25%) |
| extract.mdl | 0.02MB | — |
| combiningRule.txt | 3KB | — |
| **합계** | **41.69MB** | **~27.5MB** |

**계획서 편차**: 계획서 2.3의 "소형 모델 16MB"는 성립하지 않음(해당 크기의 공식 웹 모델 부재).
실제 예산은 원본 41.7MB / 전송(gzip) ~27.5MB. → R2(첫 방문 이탈) 리스크 증가.
완화책(2-8 데모 대시보드 + 진행률, 0-3 immutable 캐시, 4-2 Cache API)의 우선순위가 더 높아짐.
wasm 자체는 3.8MB로 npm 패키지에 포함(별도 서빙 필요, `kiwi-nlp/dist/kiwi-wasm.wasm`).

## 3. API / 토큰 오프셋 (계획서 0-2 체크리스트)

- 진입점: `KiwiBuilder.create(wasmPath)` → `builder.build({ modelFiles, modelType: 'knlm', ... })`
- `modelFiles`: `{ [파일명]: URL문자열 | ArrayBufferView }` — 워커에서 fetch 후 버퍼 전달 가능
- 토큰 필드명 확정: **`position`**(시작, 코드포인트 단위) + **`length`**. `str`(형태), `tag`(품사),
  `wordPosition`(어절 인덱스), `sentPosition`, `lineNumber` 제공. 계획서의 start/len 가정과 이름만 다름.
- **융합 음절 동작 실측** (계획서 예측대로):
  - `"들어가신다"` → `시/EP`(pos=9,len=1) + `ᆫ다/EF`(pos=9,len=2) — **오프셋 겹침** + form이 **자모 분해형**
  - `"책입니다"` → `이/VCP`(pos=5,len=1) + `ᆸ니다/EF`(pos=5,len=3) — 동일 패턴
  - `"갔다"` → `가/VV` + `었/EP` 둘 다 pos=7,len=1 (겹침)
  - 샘플 내 position 자체는 단조 비감소였으나, 겹침이 있으므로 하이라이트는 **반드시 position/length
    범위 기반**으로 구현하고 form 문자열 매칭은 금지 (2-6 테스트 설계 유지).
  - 비융합 품사(명사·어간·조사)는 `원문.slice(position, position+length) === str` 성립 확인.
- 오프셋 단위는 코드포인트. 비BMP 문자(이모지 등) 포함 입력은 UTF-16 인덱스와 어긋나므로
  변환 가드 필요 (tokenize.ts에서 처리 예정).
- `splitIntoSents()` 문장 스팬 제공 — KWIC 문장 경계에 활용 가능.
- 결과는 전체 배열로 한 번에 반환(스트리밍 API 없음) → 1-5의 청크 전송은 **입력을 청크로 쪼개는
  방식**으로 구현. 청크 분석(100청크) 오버헤드 없음 확인(2116ms vs 2410ms 단일 호출).

## 4. 성능 실측 (10,016어절 ≈ 39KB, 22,223토큰)

| 조건 | 시간 |
|---|---|
| 모델 빌드(파싱·사전 로딩, 다운로드 제외) | 2.4초 |
| tokenize 콜드(첫 호출) | 3.1초 |
| tokenize 웜업 후, Match.allWithNormalizing | 2.41초 |
| tokenize 웜업 후, Match.all | 2.14초 |
| 청크 100분할 + allWithNormalizing | 2.12초 |
| 30,048어절 | 9.4초 (선형 스케일) |

**게이트 판정**: 계획서 게이트 기준 "1만 어절 2초 초과 시 대안 평가"에 걸리는 **경계선 초과**(2.1~2.4초).
대안(mecab-wasm: 유지보수 중단·정확도 열세 / 서버 API: 운영비·프라이버시 원칙 위배)은 제품 존재
이유를 훼손하므로 **Kiwi 유지가 합리적**. 조치:
- AC-2 총 버짓 3초는 유지하되 내부 배분을 분석 2.5초 + 렌더 0.5초로 조정.
- 분석은 워커에서 실행되므로 UI 블로킹 없음(진행률 표시).
- 최종 판정은 2-9 e2e 성능 게이트에서 실제 브라우저 기준으로 재측정.
- 30만 어절(AC-3)은 ~95초 예상 → 진행률 표시가 필수이며 완주 가능(크래시 없음 확인은 1-5에서).

**2-9 e2e 게이트 결과 (Phase 2에서 확정, 같은 기기 Chromium)**:
- 최초 실측 5.77초 → 두 가지 조치로 **3초 이내 통과**:
  1. **워커 init에 웜업 tokenize 1회 추가** — 첫 분석의 JIT 콜드 스타트(~1초)를 모델 로딩
     단계로 흡수.
  2. **매치 옵션을 `Match.allWithNormalizing` → `Match.all`로 변경** — 입력 정규화
     (normalizeCoda: 구어체 오타 보정)는 tokenize를 11% 늦추는데, 교육용 표준 텍스트 위주
     사용 맥락에서 이득이 작다. 분석 워커와 데모 사전계산 스크립트에 동일 적용.
- e2e 성능 측정은 CPU 경합을 피해 `--workers=1`로 실행할 것 (병렬 실행 시 5.7초로 부풀려짐).

## 5. AC-3 (30만 어절 스트레스) 결과 — 부분 충족 ⚠

Phase 2 e2e 실측 (e2e/stress.spec.ts, 30만 어절 ≈ 67만 토큰, 분석 ~87초):

| 항목 | 기준 | 결과 |
|---|---|---|
| 완주 (크래시 없음) | 필수 | ✅ |
| 진행률 표시 지속 | 필수 | ✅ |
| 분석 중 단일 Long Task | ≤ 100ms | ⚠ 최악 146ms 1회, 나머지 ≤99ms (완화 적용 후 최종 실측) |

- 원인: 토큰 67만 개를 메인 스레드에 **객체 배열**로 축적 → V8 major GC(mark-compact)가
  분석 중 산발적 멈춤 유발. 배치 전송 자체는 문제 없음(배치당 수신 비용 < 50ms).
- 1차 완화: ① form/tag 문자열 인터닝, ② 배치 병합 1회 concat, ③ `performance.mark`
  계측으로 완료 커밋 분리 → 최악 1262ms → 146ms.
- **근본 해결(적용 완료)**: 토큰 저장을 **컬럼나 구조로 전환** — `TokenTable`
  (Uint32Array formIds/positions + Uint16Array tagIds/lengths + 어휘 사전, tokenTable.ts).
  워커는 typed array 배치 + 어휘 델타만 전송하고, 전수 집계(stats.ts)는 인덱스 직접
  접근(무할당)으로 순회한다. 소비층(kwic/reader/collocates)은 Iterable 인터페이스로 호환.
  부하 상태 측정에서도 분석 중 Long Task가 6~10개 → 1개로 감소 확인.
- **잔여 검증**: e2e 100ms 게이트의 최종 수치 확정은 유휴 머신에서 재실행 필요 —
  측정 당시 개발 기기가 외부 프로세스로 CPU 87% 점유 + 디스크 풀 상태여서 벽시계 기반
  Long Task 측정이 부풀려짐. 성능 e2e는 반드시 유휴 상태에서 `--workers=1`로 실행할 것.

## 6. 기타

- AC-1 사전 검증: `"학교가 학교를 학교에서"` → 명사 빈도 `{학교: 3}` ✅
- kiwi-nlp 배포물은 ESM 문법이나 package.json에 `"type": "module"`이 없음 → 순수 Node에서는
  직접 import 불가(Vite 번들링에서는 문제 없음). 단위 테스트에서 kiwi를 직접 로드할 일은
  분석 워커 통합 테스트뿐이므로 영향 제한적.
- Vite 설정: `optimizeDeps.exclude: ['kiwi-nlp']` + `worker.format: 'es'` 유지.
- 라이선스: kiwi-nlp는 LGPL-2.1-or-later — 동적 링크(번들 외 wasm 로딩) 사용이므로 MIT 앱과 공존
  가능하나, 고지 문구를 5-3 문서화에 포함할 것.
