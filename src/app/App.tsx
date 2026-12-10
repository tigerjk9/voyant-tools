import { useCallback, useEffect, useState } from 'react';
import { useCorpusStore } from '../corpus/useCorpusStore';
import { CorpusInput } from '../corpus/CorpusInput';
import { AnalysisControls } from '../settings/AnalysisControls';
import type { GeulnunProject } from '../share/projectFile';
import { decodeShareHash, hasShareHash } from '../share/urlShare';
import { DashboardLayout } from './DashboardLayout';
import { ErrorBanner, FatalErrorScreen, ShareLinkNotice } from './ErrorStates';
import { GuideSection } from './GuideSection';

export function App() {
  const corpus = useCorpusStore((s) => s.corpus);
  const error = useCorpusStore((s) => s.error);
  const modelState = useCorpusStore((s) => s.modelState);
  const loadModel = useCorpusStore((s) => s.loadModel);
  const loadDemoCorpus = useCorpusStore((s) => s.loadDemoCorpus);
  const importProject = useCorpusStore((s) => s.importProject);

  // 진입 시 해시를 한 번만 해석한다. 공유 링크(#d=)인데 복원이 안 되면 손상·절단으로 본다.
  const [entry] = useState(() => {
    const shared: GeulnunProject | null = decodeShareHash(window.location.hash);
    return { shared, linkBroken: !shared && hasShareHash(window.location.hash) };
  });
  const [shareLinkBroken, setShareLinkBroken] = useState(entry.linkBroken);

  // 첫 방문 경험(2-8): 모델은 백그라운드로 받고, 그동안 데모 대시보드를 보여준다.
  // 공유 링크(#d=...)로 진입하면 데모 대신 공유 프로젝트를 복원한다 (4-1).
  // 링크가 손상·절단돼 복원할 수 없으면 데모를 보여 주되 그 사실을 알린다.
  useEffect(() => {
    void loadModel();
    if (entry.shared) {
      void importProject(entry.shared);
    } else {
      void loadDemoCorpus();
    }
  }, [entry, loadModel, loadDemoCorpus, importProject]);

  // 모델 로딩 실패 후 "다시 시도": 로딩을 다시 부르고, 공유 링크로 들어온 경우 복원도 다시 한다.
  const retryModel = useCallback(async () => {
    await loadModel();
    const shared = entry.shared;
    if (
      shared &&
      useCorpusStore.getState().modelState === 'ready' &&
      !useCorpusStore.getState().corpus
    ) {
      await importProject(shared);
    }
  }, [entry, loadModel, importProject]);

  // 브라우저 미지원만 전체 화면으로 막는다. 모델 로딩 실패는 배너 + 다시 시도로 회복한다.
  const fatal = error && error.kind === 'unsupported-browser';

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-top">
          <h1 className="header-logo" aria-label="글눈 (Geulnun)">
            <span className="logo-tile logo-tile-a" aria-hidden="true">
              글
            </span>
            <span className="logo-tile logo-tile-b" aria-hidden="true">
              눈
            </span>
            <span className="logo-roman" aria-hidden="true">
              Geulnun
            </span>
          </h1>
          {modelState === 'ready' ? (
            <span className="model-badge model-ready" data-testid="model-ready" role="status">
              <span className="status-dot pulsing"></span> 실시간 형태소 엔진 가동 중
            </span>
          ) : modelState === 'loading' ? (
            <span className="model-badge model-loading" role="status">
              <span className="status-dot loading-spin"></span> 엔진 예열 중...
            </span>
          ) : modelState === 'error' ? (
            <span className="model-badge model-error" role="status">
              <span className="status-dot"></span> 분석 엔진 오류
            </span>
          ) : (
            <span className="model-badge model-idle" role="status">
              <span className="status-dot"></span> 분석 엔진 대기 중
            </span>
          )}
        </div>
        <div className="header-bottom">
          <p className="header-slogan">조사·어미 걷어내고, 한국어 알맹이만 똑똑하게!</p>
          <p className="header-desc">
            한국어 텍스트를 형태소 단위로 정밀하게 세분화하여 분석하는 무료 오프라인 웹 대시보드입니다.
          </p>
        </div>
      </header>
      <main className="app-main">
        {fatal ? (
          <FatalErrorScreen message={error.message} />
        ) : (
          <>
            <CorpusInput />
            {shareLinkBroken ? <ShareLinkNotice onClose={() => setShareLinkBroken(false)} /> : null}
            <ErrorBanner onRetryModel={() => void retryModel()} />
            <AnalysisControls />
            {corpus ? (
              <DashboardLayout />
            ) : (
              <p className="empty-state">
                텍스트를 입력하거나 업로드하고 <strong>분석하기</strong>를 누르면 워드클라우드·추이·문맥·리더가
                연동된 대시보드가 나타납니다.
              </p>
            )}
          </>
        )}
      </main>
      <GuideSection />
      <footer className="app-footer">
        <p className="footer-credit">
          <span className="footer-credit-label">만든이</span>
          <span className="footer-credit-org">대전광역시교육청 AI 디지털 교육지원단</span>
          <span className="footer-credit-name">교사 김진관</span>
        </p>
        <p className="footer-tech">
          분석은 전부 브라우저 안에서 실행됩니다 · 형태소 분석기:{' '}
          <a href="https://github.com/bab2min/Kiwi" target="_blank" rel="noreferrer">
            Kiwi WASM
          </a>
        </p>
      </footer>
    </div>
  );
}
