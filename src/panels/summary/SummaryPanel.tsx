// 요약 패널 — 문서 수, 총/고유 형태소, TTR, 상위 빈도 (2-3)
import { useMemo } from 'react';
import { Panel } from '../../shared/Panel';
import { useCorpusStore } from '../../corpus/useCorpusStore';
import { corpusSummary } from '../../analysis/stats';

export function SummaryPanel() {
  const corpus = useCorpusStore((s) => s.corpus);
  const filterMode = useCorpusStore((s) => s.filterMode);
  const stopwords = useCorpusStore((s) => s.stopwords);
  const selectTerm = useCorpusStore((s) => s.selectTerm);

  const summary = useMemo(() => {
    if (!corpus) return null;
    return corpusSummary(corpus, { mode: filterMode, stopwords });
  }, [corpus, filterMode, stopwords]);

  if (!summary) return null;

  return (
    <Panel title="요약" gridArea="summary">
      <dl className="summary-grid">
        <div>
          <dt>문서</dt>
          <dd>{summary.documentCount.toLocaleString()}개</dd>
        </div>
        <div>
          <dt>단어(형태소)</dt>
          <dd>{summary.totalTokens.toLocaleString()}개</dd>
        </div>
        <div>
          <dt>고유 단어</dt>
          <dd>{summary.uniqueTerms.toLocaleString()}개</dd>
        </div>
        <div>
          <dt>어휘 다양성(TTR)</dt>
          <dd>{summary.ttr.toFixed(3)}</dd>
        </div>
      </dl>
      <h3 className="summary-subtitle">최다 빈도 단어</h3>
      <ol className="summary-top-terms">
        {summary.topTerms.map((t) => (
          <li key={t.term}>
            <button type="button" className="term-link" onClick={() => selectTerm(t.term)}>
              {t.term}
            </button>{' '}
            ({t.count.toLocaleString()}회)
          </li>
        ))}
      </ol>
      <p className="summary-note">
        형태소 분석에는 오류가 있을 수 있습니다(신조어·고유명사 등). 결과는 참고용으로 활용해
        주세요.
      </p>
    </Panel>
  );
}
