// 에러 상태 화면 (AC-10): 백지 화면 금지 — 원인과 다음 행동을 항상 안내한다
import { useCorpusStore } from '../corpus/useCorpusStore';

/** 복구 불가능한 오류 (미지원 브라우저 / 모델 로딩 실패) 전체 화면 */
export function FatalErrorScreen({ message }: { message: string }) {
  return (
    <div className="fatal-error" role="alert">
      <h2>분석 엔진을 시작할 수 없습니다</h2>
      <p>{message}</p>
      <button type="button" onClick={() => window.location.reload()}>
        새로고침
      </button>
    </div>
  );
}

/** 입력 검증 실패·분석 실패 등 회복 가능한 오류 배너 */
export function ErrorBanner() {
  const error = useCorpusStore((s) => s.error);
  if (!error || error.kind === 'unsupported-browser' || error.kind === 'model-load-failed') {
    return null;
  }
  return (
    <div className="error-banner" role="alert">
      {error.message}
    </div>
  );
}
