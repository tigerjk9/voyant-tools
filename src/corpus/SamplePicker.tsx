// 예시 코퍼스 원클릭 로드 (3-3)
import { useState } from 'react';
import { SAMPLES } from '../samples/manifest';
import { useCorpusStore } from './useCorpusStore';

export function SamplePicker() {
  const analyze = useCorpusStore((s) => s.analyze);
  const setInputError = useCorpusStore((s) => s.setInputError);
  const status = useCorpusStore((s) => s.status);
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const loadSample = async (id: string) => {
    const sample = SAMPLES.find((s) => s.id === id);
    if (!sample) return;
    setLoadingId(id);
    try {
      const res = await fetch(sample.path);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      await analyze([{ id: `sample-${sample.id}`, title: sample.title, text }]);
    } catch (error) {
      console.error('예시 코퍼스 로딩 실패:', error);
      setInputError('예시 텍스트를 불러오지 못했습니다. 네트워크 상태를 확인해 주세요.');
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div className="sample-picker" aria-label="예시 텍스트">
      <span className="sample-picker-label">예시로 시작:</span>
      {SAMPLES.map((s) => (
        <button
          key={s.id}
          type="button"
          className="sample-chip"
          title={s.source}
          disabled={status === 'analyzing' || loadingId !== null}
          onClick={() => void loadSample(s.id)}
        >
          {loadingId === s.id ? '불러오는 중…' : s.title}
        </button>
      ))}
    </div>
  );
}
