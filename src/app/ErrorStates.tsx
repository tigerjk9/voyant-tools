// 에러 상태 화면 (AC-10): 백지 화면 금지 — 원인과 다음 행동을 항상 안내한다
import { useCorpusStore } from '../corpus/useCorpusStore';

/** 복구 불가능한 오류 (미지원 브라우저) 전체 화면 */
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

/**
 * 회복 가능한 오류 배너 — 입력 검증 실패·분석 실패·모델 로딩 실패.
 * 모델 로딩 실패는 대시보드(데모·예시)를 그대로 두고 "다시 시도"만 붙인다.
 */
export function ErrorBanner({ onRetryModel }: { onRetryModel?: () => void }) {
  const error = useCorpusStore((s) => s.error);
  const modelState = useCorpusStore((s) => s.modelState);
  const clearError = useCorpusStore((s) => s.clearError);
  const hasCorpus = useCorpusStore((s) => s.corpus !== null);
  if (!error || error.kind === 'unsupported-browser') {
    return null;
  }
  const modelFailed = error.kind === 'model-load-failed';
  return (
    <div className="error-banner" role="alert">
      <p className="error-banner-text">
        {error.message}
        {modelFailed && hasCorpus ? ' 미리 분석해 둔 예시 결과는 계속 볼 수 있습니다.' : null}
      </p>
      {modelFailed && onRetryModel ? (
        <button
          type="button"
          className="error-banner-action"
          onClick={onRetryModel}
          disabled={modelState === 'loading'}
        >
          다시 시도
        </button>
      ) : null}
      <button
        type="button"
        className="error-banner-close"
        onClick={clearError}
        aria-label="오류 안내 닫기"
      >
        &times;
      </button>
    </div>
  );
}

/** 공유 링크(#d=)가 있었지만 복원하지 못했을 때 — 데모를 보여 주되 이유를 알린다 */
export function ShareLinkNotice({ onClose }: { onClose: () => void }) {
  return (
    <div className="error-banner error-banner--warn" role="alert">
      <p className="error-banner-text">
        공유 링크가 손상됐거나 잘려서 열지 못했습니다. 보낸 분께 프로젝트 파일(.json)을 요청해
        주세요.
      </p>
      <button
        type="button"
        className="error-banner-close"
        onClick={onClose}
        aria-label="공유 링크 안내 닫기"
      >
        &times;
      </button>
    </div>
  );
}
