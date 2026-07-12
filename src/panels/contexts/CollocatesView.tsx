// 연어(공기어) 뷰 (4-3) — 문맥 패널의 탭
import { useMemo } from 'react';
import { useCorpusStore } from '../../corpus/useCorpusStore';
import { collocatesForTerm } from '../../analysis/collocates';

export function CollocatesView() {
  const corpus = useCorpusStore((s) => s.corpus);
  const selectedTerm = useCorpusStore((s) => s.selectedTerm);
  const filterMode = useCorpusStore((s) => s.filterMode);
  const stopwords = useCorpusStore((s) => s.stopwords);
  const selectTerm = useCorpusStore((s) => s.selectTerm);

  const collocates = useMemo(() => {
    if (!corpus || !selectedTerm) return [];
    return collocatesForTerm(corpus, selectedTerm, { mode: filterMode, stopwords });
  }, [corpus, selectedTerm, filterMode, stopwords]);

  if (!selectedTerm) {
    return <p className="panel-empty">단어를 선택하면 함께 쓰인 단어를 보여줍니다.</p>;
  }
  if (collocates.length === 0) {
    return <p className="panel-empty">주변에서 함께 쓰인 내용어가 없습니다.</p>;
  }

  const max = collocates[0].count;
  return (
    <table className="collocates-table" data-testid="collocates-table">
      <thead>
        <tr>
          <th scope="col">공기어</th>
          <th scope="col">횟수</th>
          <th scope="col" aria-hidden="true"></th>
        </tr>
      </thead>
      <tbody>
        {collocates.map((c) => (
          <tr key={c.term}>
            <td>
              <button type="button" className="term-link" onClick={() => selectTerm(c.term)}>
                {c.term}
              </button>
            </td>
            <td className="collocate-count">{c.count}</td>
            <td className="collocate-bar-cell">
              <div className="collocate-bar" style={{ width: `${(c.count / max) * 100}%` }} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
