# 글눈 (Geulnun)

**https://geulnun.vercel.app**

> 한국어 텍스트를 브라우저에 넣으면, **형태소 기반** 워드클라우드·빈도 추이·용례(KWIC)·통계를
> 연동형 대시보드로 보여주는 무료 웹서비스. [Voyant Tools](https://voyant-tools.org)의 연동형
> 5패널 UX를 계승하되, 분석 단위를 어절이 아닌 형태소로 교체했다.

"학교가, 학교를, 학교에서"가 서로 다른 단어로 집계되는 기존 도구와 달리, 글눈은 `학교 × 3`으로
제대로 센다. 조사·어미는 품사 필터로 자동 제외된다.

## 핵심 특징

- **형태소 기반 분석** — [Kiwi](https://github.com/bab2min/Kiwi) WASM이 브라우저 안에서 실행
- **프라이버시** — 텍스트가 브라우저 밖으로 전송되지 않음 (분석 중 네트워크 요청 0건, e2e로 검증)
- **연동형 5패널** — 워드클라우드 클릭 → 추이·문맥·리더가 동시에 갱신
- **서버 없음** — 정적 호스팅만으로 동작 (운영비 0원)
- **HWPX 지원 예정** — 한국 문서 환경 대응 (Phase 3)

## 개발 시작

```bash
npm install
npm run fetch-model        # Kiwi 형태소 모델 다운로드 (~42MB, 최초 1회)
node scripts/precompute-demo.mjs   # 데모 대시보드 데이터 생성
npm run dev
```

| 명령 | 설명 |
|---|---|
| `npm test` | 단위 테스트 (vitest) |
| `npm run test:e2e` | e2e + 성능 게이트 (Playwright — 성능 측정은 `--workers=1` 권장) |
| `npm run build` | 타입체크 + 프로덕션 빌드 |
| `npm run lint` | ESLint |

## 아키텍처

```
입력(붙여넣기/.txt) → zod 검증(10MB/50문서 한도) → Web Worker(Kiwi WASM, 청크 분석 + 배치 전송)
→ AnalyzedCorpus(불변) → zustand 스토어 → 5개 패널 구독 → 단어 선택 → 전 패널 반응
```

- 계획서: `.omc/plans/korean-voyant-plan.md`
- 기술 검증 기록(모델 버전 호환·오프셋·성능): `docs/spike-kiwi.md`

## 주의: kiwi-nlp 버전 고정

`kiwi-nlp`(wasm)과 모델 파일은 **마이너 버전이 일치해야** 한다. 현재 `0.21.0` + `v0.21.0 base`
모델로 고정되어 있으며, 업그레이드 시 `docs/spike-kiwi.md`의 호환성 표를 갱신할 것.

## 라이선스

- 앱 코드: MIT ([LICENSE](LICENSE))
- 형태소 분석기 [Kiwi](https://github.com/bab2min/Kiwi) (`kiwi-nlp`): LGPL-2.1-or-later — wasm
  바이너리를 수정 없이 동적 로딩으로 사용
- 예시 코퍼스: 김유정 「동백꽃」(1936) — 저작권 만료(사후 70년 경과), 위키문헌 텍스트
