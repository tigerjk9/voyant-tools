// 문서 비교 뷰 (4-4) — 추이 패널의 탭 (문서 2개 이상일 때)
import { useMemo, useState } from 'react';
import { useCorpusStore } from '../../corpus/useCorpusStore';
import { compareDocuments } from '../../analysis/compare';

export function CompareView() {
  const corpus = useCorpusStore((s) => s.corpus);
  const filterMode = useCorpusStore((s) => s.filterMode);
  const stopwords = useCorpusStore((s) => s.stopwords);
  const selectTerm = useCorpusStore((s) => s.selectTerm);
  const [aIndex, setAIndex] = useState(0);
  const [bIndex, setBIndex] = useState(1);

  const rows = useMemo(() => {
    if (!corpus || corpus.documents.length < 2) return [];
    const a = Math.min(aIndex, corpus.documents.length - 1);
    const b = Math.min(bIndex, corpus.documents.length - 1);
    return compareDocuments(corpus, a, b, { mode: filterMode, stopwords });
  }, [corpus, aIndex, bIndex, filterMode, stopwords]);

  if (!corpus || corpus.documents.length < 2) {
    return <p className="panel-empty">문서가 2개 이상일 때 비교할 수 있습니다.</p>;
  }

  const maxRel = Math.max(1, ...rows.map((r) => Math.max(r.aRel, r.bRel)));

  return (
    <div className="compare-view" data-testid="compare-view">
      <div className="compare-selects">
        <select value={aIndex} onChange={(e) => setAIndex(Number(e.target.value))} aria-label="비교 문서 A">
          {corpus.documents.map((d, i) => (
            <option key={d.id} value={i}>
              A: {d.title}
            </option>
          ))}
        </select>
        <select value={bIndex} onChange={(e) => setBIndex(Number(e.target.value))} aria-label="비교 문서 B">
          {corpus.documents.map((d, i) => (
            <option key={d.id} value={i}>
              B: {d.title}
            </option>
          ))}
        </select>
      </div>
      <table className="compare-table">
        <thead>
          <tr>
            <th scope="col">A (1000토큰당)</th>
            <th scope="col">단어</th>
            <th scope="col">B (1000토큰당)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.term}>
              <td className="compare-a">
                <span className="compare-value">{r.aRel.toFixed(1)}</span>
                <div className="compare-bar a" style={{ width: `${(r.aRel / maxRel) * 100}%` }} />
              </td>
              <td className="compare-term">
                <button type="button" className="term-link" onClick={() => selectTerm(r.term)}>
                  {r.term}
                </button>
              </td>
              <td className="compare-b">
                <div className="compare-bar b" style={{ width: `${(r.bRel / maxRel) * 100}%` }} />
                <span className="compare-value">{r.bRel.toFixed(1)}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
