// 요약 패널 — 문서 수, 총/고유 형태소, TTR, 상위 빈도 (2-3)
import { useMemo } from 'react';
import { Panel } from '../../shared/Panel';
import { useCorpusStore } from '../../corpus/useCorpusStore';
import { corpusSummary, distinctiveTermsPerDocument } from '../../analysis/stats';

export function SummaryPanel() {
  const corpus = useCorpusStore((s) => s.corpus);
  const filterMode = useCorpusStore((s) => s.filterMode);
  const stopwords = useCorpusStore((s) => s.stopwords);
  const selectTerm = useCorpusStore((s) => s.selectTerm);

  const summary = useMemo(() => {
    if (!corpus) return null;
    return corpusSummary(corpus, { mode: filterMode, stopwords });
  }, [corpus, filterMode, stopwords]);

  // Voyant Summary의 "distinctive words" 대응 — 문서 2개 이상일 때만
  const distinctive = useMemo(() => {
    if (!corpus) return [];
    return distinctiveTermsPerDocument(corpus, { mode: filterMode, stopwords });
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

      <h3 className="summary-subtitle">분석 대상 문서 상세 목록</h3>
      <div className="summary-docs-table-wrapper">
        <table className="summary-docs-table" data-testid="doc-stats-table">
          <thead>
            <tr>
              <th>문서 제목</th>
              <th>총 단어 수</th>
              <th>고유 단어 수</th>
              <th>다양성(TTR)</th>
            </tr>
          </thead>
          <tbody>
            {summary.perDocument.map((doc) => (
              <tr key={doc.title}>
                <td className="doc-title-cell" title={doc.title}>
                  {doc.title}
                </td>
                <td>{doc.totalTokens.toLocaleString()}개</td>
                <td>{doc.uniqueTerms.toLocaleString()}개</td>
                <td>{doc.ttr.toFixed(3)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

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
      
      {distinctive.length > 0 ? (
        <>
          <h3 className="summary-subtitle">문서별 특징 단어 (TF-IDF)</h3>
          <ul className="summary-distinctive">
            {distinctive.map((d) => (
              <li key={d.title}>
                <span className="distinctive-doc">{d.title}:</span>{' '}
                {d.terms.map((t, i) => (
                  <span key={t.term}>
                    {i > 0 ? ', ' : ''}
                    <button
                      type="button"
                      className="term-link"
                      onClick={() => selectTerm(t.term)}
                    >
                      {t.term}
                    </button>
                  </span>
                ))}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <p className="summary-note">
        형태소 분석에는 오류가 있을 수 있습니다(신조어·고유명사 등). 결과는 참고용으로 활용해
        주세요.
      </p>
    </Panel>
  );
}
