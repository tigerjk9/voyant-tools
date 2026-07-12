// 문맥(KWIC)·연어 패널 — 선택 단어의 전체 용례(클릭 시 리더 스크롤) + 공기어 탭 (2-5, 4-3)
import { useMemo, useState } from 'react';
import { Panel } from '../../shared/Panel';
import { useCorpusStore } from '../../corpus/useCorpusStore';
import { kwicForTerm } from '../../analysis/kwic';
import { CollocatesView } from './CollocatesView';

type SortKey = 'position' | 'left' | 'right';
type Tab = 'kwic' | 'collocates';

export function ContextsPanel() {
  const corpus = useCorpusStore((s) => s.corpus);
  const selectedTerm = useCorpusStore((s) => s.selectedTerm);
  const focusReaderAt = useCorpusStore((s) => s.focusReaderAt);
  const [sortKey, setSortKey] = useState<SortKey>('position');
  const [tab, setTab] = useState<Tab>('kwic');

  const entries = useMemo(() => {
    if (!corpus || !selectedTerm) return [];
    const list = kwicForTerm(corpus, selectedTerm);
    if (sortKey === 'position') return list;
    return [...list].sort((a, b) => a[sortKey].localeCompare(b[sortKey], 'ko'));
  }, [corpus, selectedTerm, sortKey]);

  return (
    <Panel
      title={
        tab === 'collocates'
          ? selectedTerm
            ? `연어 — ${selectedTerm}`
            : '연어'
          : selectedTerm
            ? `문맥 — ${selectedTerm} (${entries.length}회)`
            : '문맥'
      }
      gridArea="contexts"
      toolbar={
        <>
          <div className="panel-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'kwic'}
              className={tab === 'kwic' ? 'is-active' : ''}
              onClick={() => setTab('kwic')}
            >
              문맥
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'collocates'}
              className={tab === 'collocates' ? 'is-active' : ''}
              onClick={() => setTab('collocates')}
            >
              연어
            </button>
          </div>{' '}
          {tab === 'kwic' ? (
            <label className="toolbar-label">
              정렬{' '}
              <select
                value={sortKey}
                onChange={(e) => setSortKey(e.target.value as SortKey)}
                aria-label="용례 정렬 기준"
              >
                <option value="position">출현 순</option>
                <option value="left">앞 문맥</option>
                <option value="right">뒤 문맥</option>
              </select>
            </label>
          ) : null}
        </>
      }
    >
      {tab === 'collocates' ? (
        <CollocatesView />
      ) : !selectedTerm ? (
        <p className="panel-empty">워드클라우드나 요약에서 단어를 선택해 보세요.</p>
      ) : (
        <table className="kwic-table" data-testid="kwic-table">
          <thead>
            <tr>
              <th scope="col" className="kwic-left">
                앞 문맥
              </th>
              <th scope="col">단어</th>
              <th scope="col" className="kwic-right">
                뒤 문맥
              </th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr
                key={`${e.docIndex}-${e.position}`}
                tabIndex={0}
                onClick={() => focusReaderAt({ docIndex: e.docIndex, position: e.position })}
                onKeyDown={(ev) => {
                  if (ev.key === 'Enter') {
                    focusReaderAt({ docIndex: e.docIndex, position: e.position });
                  }
                }}
                title={`${e.docTitle} — 리더에서 보기`}
              >
                <td className="kwic-left">{e.left}</td>
                <td className="kwic-match">{e.match}</td>
                <td className="kwic-right">{e.right}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  );
}
