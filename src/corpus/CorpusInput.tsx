// 코퍼스 입력: 붙여넣기 + 파일 업로드(txt/docx/hwpx/pdf) + 모델/분석 진행률 (1-1, 2-8, 3-2)
import { useState, type ChangeEvent } from 'react';
import { useCorpusStore } from './useCorpusStore';
import { ingestPastedText } from './ingest/txt';
import { FILE_ACCEPT, ingestFile } from './ingest';
import { SamplePicker } from './SamplePicker';

export function CorpusInput() {
  const [text, setText] = useState('');
  const status = useCorpusStore((s) => s.status);
  const modelState = useCorpusStore((s) => s.modelState);
  const modelProgress = useCorpusStore((s) => s.modelProgress);
  const analysisProgress = useCorpusStore((s) => s.analysisProgress);
  const corpusSource = useCorpusStore((s) => s.corpusSource);
  const analyze = useCorpusStore((s) => s.analyze);
  const setInputError = useCorpusStore((s) => s.setInputError);

  const analyzing = status === 'analyzing';

  const handleAnalyzeClick = () => {
    void analyze([ingestPastedText(text)]);
  };

  const handleFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])];
    e.target.value = ''; // 같은 파일 재선택 허용
    if (files.length === 0) return;
    try {
      const docs = await Promise.all(files.map(ingestFile));
      void analyze(docs);
    } catch (error) {
      setInputError(
        error instanceof Error ? error.message : '파일에서 텍스트를 추출하지 못했습니다.',
      );
    }
  };

  const downloadPercent =
    modelProgress && modelProgress.totalBytes > 0
      ? Math.round((modelProgress.loadedBytes / modelProgress.totalBytes) * 100)
      : 0;

  return (
    <section className="corpus-input" aria-label="텍스트 입력">
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="분석할 한국어 텍스트를 붙여넣으세요. (예: 소설, 연설문, 뉴스 기사…)"
        rows={4}
        aria-label="분석할 텍스트"
        disabled={analyzing}
      />
      <div className="corpus-input-actions">
        <button
          type="button"
          className="primary"
          onClick={handleAnalyzeClick}
          disabled={analyzing || text.trim().length === 0}
        >
          {analyzing ? `분석 중 ${Math.round(analysisProgress * 100)}%` : '분석하기'}
        </button>
        <label className="file-label">
          파일 열기 (.txt .docx .hwpx .pdf)
          <input
            type="file"
            accept={FILE_ACCEPT}
            multiple
            onChange={handleFiles}
            disabled={analyzing}
          />
        </label>
        <span className="privacy-note">텍스트는 브라우저 밖으로 전송되지 않습니다.</span>
      </div>

      <SamplePicker />

      {modelState === 'loading' ? (
        <div className="model-progress" role="status">
          <p>
            형태소 분석 모델 내려받는 중… {downloadPercent}% (최초 1회, 약 42MB — 이후 방문에는
            다시 받지 않습니다)
          </p>
          <progress max={100} value={downloadPercent} />
        </div>
      ) : null}

      {corpusSource === 'demo' ? (
        <p className="demo-banner" role="status">
          아래는 예시 분석 결과(김유정 「동백꽃」)입니다. 텍스트를 붙여넣으면 내 분석으로
          바뀝니다.
        </p>
      ) : null}
    </section>
  );
}
