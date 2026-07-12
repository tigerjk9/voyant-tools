import { useEffect } from 'react';
import { useCorpusStore } from '../corpus/useCorpusStore';
import { CorpusInput } from '../corpus/CorpusInput';
import { AnalysisControls } from '../settings/AnalysisControls';
import { decodeShareHash } from '../share/urlShare';
import { DashboardLayout } from './DashboardLayout';
import { ErrorBanner, FatalErrorScreen } from './ErrorStates';
import { GuideSection } from './GuideSection';

export function App() {
  const corpus = useCorpusStore((s) => s.corpus);
  const error = useCorpusStore((s) => s.error);
  const modelState = useCorpusStore((s) => s.modelState);
  const loadModel = useCorpusStore((s) => s.loadModel);
  const loadDemoCorpus = useCorpusStore((s) => s.loadDemoCorpus);
  const importProject = useCorpusStore((s) => s.importProject);

  // 첫 방문 경험(2-8): 모델은 백그라운드로 받고, 그동안 데모 대시보드를 보여준다.
  // 공유 링크(#d=...)로 진입하면 데모 대신 공유 프로젝트를 복원한다 (4-1).
  useEffect(() => {
    void loadModel();
    const shared = decodeShareHash(window.location.hash);
    if (shared) {
      void importProject(shared);
    } else {
      void loadDemoCorpus();
    }
  }, [loadModel, loadDemoCorpus, importProject]);

  const fatal =
    error && (error.kind === 'unsupported-browser' || error.kind === 'model-load-failed');

  return (
    <div className="app-shell">
      <header className="app-header">
        <h1>글눈</h1>
        <p>
          한국어 텍스트를 형태소 단위로 분석하는 무료 웹서비스 — 조사·어미를 걸러 제대로 셉니다
        </p>
        {modelState === 'ready' ? (
          <span className="model-chip" data-testid="model-ready">
            분석 엔진 준비됨
          </span>
        ) : null}
      </header>
      <main className="app-main">
        {fatal ? (
          <FatalErrorScreen message={error.message} />
        ) : (
          <>
            <CorpusInput />
            <ErrorBanner />
            <AnalysisControls />
            {corpus ? (
              <DashboardLayout />
            ) : (
              <p className="empty-state">
                텍스트를 붙여넣고 <strong>분석하기</strong>를 누르면 워드클라우드·추이·문맥·리더가
                연동된 대시보드가 나타납니다.
              </p>
            )}
          </>
        )}
      </main>
      <GuideSection />
      <footer className="app-footer">
        <p>
          분석은 전부 브라우저 안에서 실행됩니다 · 형태소 분석기:{' '}
          <a href="https://github.com/bab2min/Kiwi" target="_blank" rel="noreferrer">
            Kiwi
          </a>
        </p>
      </footer>
    </div>
  );
}
