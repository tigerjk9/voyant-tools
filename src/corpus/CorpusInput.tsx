// 코퍼스 입력: 붙여넣기 + 파일 대기(스테이징) + 드래그앤드롭 + 모델/분석 진행률
// 파일은 선택 즉시 분석하지 않고 대기 목록에 쌓은 뒤 "분석하기"로 일괄 시작한다 (③)
import { useState, type ChangeEvent, type DragEvent } from 'react';
import { useCorpusStore } from './useCorpusStore';
import { ingestPastedText } from './ingest/txt';
import { ACCEPTED_EXTENSIONS, FILE_ACCEPT, ingestFile } from './ingest';
import { SamplePicker } from './SamplePicker';

interface StagedFile {
  id: string;
  file: File;
}

function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `f-${Math.random().toString(36).slice(2)}`;
}

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot === -1 ? '?' : name.slice(dot + 1).toUpperCase();
}

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)}MB`;
  return `${Math.max(1, Math.round(bytes / 1024))}KB`;
}

export function CorpusInput() {
  const [text, setText] = useState('');
  const [staged, setStaged] = useState<StagedFile[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const status = useCorpusStore((s) => s.status);
  const modelState = useCorpusStore((s) => s.modelState);
  const modelProgress = useCorpusStore((s) => s.modelProgress);
  const analysisProgress = useCorpusStore((s) => s.analysisProgress);
  const corpusSource = useCorpusStore((s) => s.corpusSource);
  const analyze = useCorpusStore((s) => s.analyze);
  const setInputError = useCorpusStore((s) => s.setInputError);

  const analyzing = status === 'analyzing';
  const nothingToAnalyze = text.trim().length === 0 && staged.length === 0;

  const stageFiles = (files: File[]) => {
    const supported: StagedFile[] = [];
    const rejected: string[] = [];
    for (const file of files) {
      const ok = ACCEPTED_EXTENSIONS.some((ext) => file.name.toLowerCase().endsWith(ext));
      if (ok) {
        supported.push({ id: newId(), file });
      } else {
        rejected.push(file.name);
      }
    }
    if (rejected.length > 0) {
      setInputError(
        `지원하지 않는 형식이라 대기 목록에서 제외했습니다: ${rejected.join(', ')} (지원: ${ACCEPTED_EXTENSIONS.join(', ')})`,
      );
    }
    if (supported.length > 0) {
      setStaged((prev) => [...prev, ...supported]);
    }
  };

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    stageFiles([...(e.target.files ?? [])]);
    e.target.value = ''; // 같은 파일 재선택 허용
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (analyzing) return;
    stageFiles([...e.dataTransfer.files]);
  };

  const removeStaged = (id: string) => {
    setStaged((prev) => prev.filter((s) => s.id !== id));
  };

  const handleAnalyzeClick = async () => {
    try {
      const docs = await Promise.all(staged.map((s) => ingestFile(s.file)));
      if (text.trim().length > 0) {
        docs.unshift(ingestPastedText(text));
      }
      await analyze(docs);
      // 분석이 정상 접수됐으면 대기 목록 비움 (검증·파싱 실패 시 유지)
      if (!useCorpusStore.getState().error) {
        setStaged([]);
      }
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
      <div
        className={`dropzone${dragOver ? ' is-dragover' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
      >
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="분석할 한국어 텍스트를 붙여넣거나, 파일을 이곳에 드래그하세요. (예: 소설, 연설문, 뉴스 기사…)"
          rows={4}
          aria-label="분석할 텍스트"
          disabled={analyzing}
        />
        {dragOver ? <div className="dropzone-hint">여기에 놓으면 대기 목록에 추가됩니다</div> : null}
      </div>

      {staged.length > 0 ? (
        <div className="staged-files" aria-label="분석 대기 파일">
          {staged.map((s) => (
            <span key={s.id} className="staged-card">
              <span className="staged-name" title={s.file.name}>
                {s.file.name}
              </span>
              <span className="staged-badge">
                {extensionOf(s.file.name)} · {formatSize(s.file.size)}
              </span>
              <button
                type="button"
                className="staged-remove"
                aria-label={`${s.file.name} 대기 목록에서 제거`}
                onClick={() => removeStaged(s.id)}
                disabled={analyzing}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      ) : null}

      <div className="corpus-input-actions">
        <button
          type="button"
          className="primary"
          onClick={() => void handleAnalyzeClick()}
          disabled={analyzing || nothingToAnalyze}
        >
          {analyzing
            ? `분석 중 ${Math.round(analysisProgress * 100)}%`
            : staged.length > 0
              ? `분석하기 (파일 ${staged.length}개${text.trim() ? ' + 텍스트' : ''})`
              : '분석하기'}
        </button>
        <label className="file-label">
          파일 추가 (.txt .docx .hwpx .pdf)
          <input
            type="file"
            accept={FILE_ACCEPT}
            multiple
            onChange={handleFileInput}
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
