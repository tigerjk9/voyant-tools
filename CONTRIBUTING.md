# 기여 안내

글눈에 관심 가져주셔서 감사합니다.

## 개발 환경

```bash
npm install
npm run fetch-model                 # Kiwi 모델 다운로드 (최초 1회, ~35MB)
node scripts/precompute-demo.mjs    # 데모 대시보드 데이터 생성
npm run dev
```

## 검증 (PR 전 필수)

| 명령 | 기준 |
|---|---|
| `npm test` | 전부 통과, analysis/·corpus/ 커버리지 80%+ |
| `npm run build` | 0 에러 |
| `npm run lint` | 0 에러 |
| `npx playwright test --workers=1` | 전부 통과 (성능 측정 포함 — 유휴 상태에서 실행) |

## 규칙

- 불변성: 객체를 변경하지 말고 새로 만듭니다.
- 파일 800줄·함수 50줄 이하, 기능(도메인)별 폴더 구조를 유지합니다.
- 사용자 입력은 zod로 경계 검증합니다.
- **kiwi-nlp와 모델 버전은 마이너까지 일치**해야 합니다. 올리려면 `docs/spike-kiwi.md`의
  호환성 표를 갱신하고 스파이크를 다시 실행하세요.
- 분석 계층(src/analysis/)은 UI 무관 순수 함수로 유지하고 단위 테스트를 먼저 작성합니다.
