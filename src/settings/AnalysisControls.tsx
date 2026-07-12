// 분석 설정 바 (3-4 불용어 편집, 3-5 품사 필터, 3-6 CSV 내보내기)
import { useMemo, useState } from 'react';
import { useCorpusStore } from '../corpus/useCorpusStore';
import type { PosFilterMode } from '../analysis/types';
import { termFrequencies } from '../analysis/stats';
import { csvBlob } from '../export/csv';
import { downloadBlob } from '../shared/download';
import { ShareControls } from '../share/ShareControls';

const FILTER_LABELS: Record<PosFilterMode, string> = {
  nouns: '명사만',
  content: '명사+용언',
  all: '전체 형태소',
};

function StopwordEditor({ onClose }: { onClose: () => void }) {
  const stopwords = useCorpusStore((s) => s.stopwords);
  const setStopwords = useCorpusStore((s) => s.setStopwords);
  const resetStopwords = useCorpusStore((s) => s.resetStopwords);
  const [draft, setDraft] = useState(() => [...stopwords].join(', '));

  const save = () => {
    setStopwords(draft.split(/[,\n]/));
    onClose();
  };

  return (
    <div className="stopword-editor">
      <p className="stopword-hint">
        빈도에서 제외할 단어를 쉼표 또는 줄바꿈으로 구분해 입력하세요. 저장하면 브라우저에
        기억됩니다.
      </p>
      <textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        rows={5}
        aria-label="불용어 목록"
      />
      <div className="stopword-actions">
        <button type="button" className="primary" onClick={save}>
          저장
        </button>
        <button
          type="button"
          onClick={() => {
            resetStopwords();
            onClose();
          }}
        >
          기본값 복원
        </button>
        <button type="button" onClick={onClose}>
          닫기
        </button>
      </div>
    </div>
  );
}

export function AnalysisControls() {
  const corpus = useCorpusStore((s) => s.corpus);
  const filterMode = useCorpusStore((s) => s.filterMode);
  const setFilterMode = useCorpusStore((s) => s.setFilterMode);
  const stopwords = useCorpusStore((s) => s.stopwords);
  const [editorOpen, setEditorOpen] = useState(false);

  const options = useMemo(() => ({ mode: filterMode, stopwords }), [filterMode, stopwords]);

  const exportCsv = () => {
    if (!corpus) return;
    downloadBlob(csvBlob(termFrequencies(corpus, options)), '글눈-빈도표.csv');
  };

  if (!corpus) return null;

  return (
    <div className="analysis-controls">
      <label className="toolbar-label">
        품사 필터{' '}
        <select
          value={filterMode}
          onChange={(e) => setFilterMode(e.target.value as PosFilterMode)}
          aria-label="품사 필터"
        >
          {(Object.keys(FILTER_LABELS) as PosFilterMode[]).map((mode) => (
            <option key={mode} value={mode}>
              {FILTER_LABELS[mode]}
            </option>
          ))}
        </select>
      </label>
      <button type="button" onClick={() => setEditorOpen((v) => !v)}>
        불용어 편집 ({stopwords.size})
      </button>
      <button type="button" onClick={exportCsv}>
        빈도표 CSV
      </button>
      <ShareControls />
      {editorOpen ? <StopwordEditor onClose={() => setEditorOpen(false)} /> : null}
    </div>
  );
}
