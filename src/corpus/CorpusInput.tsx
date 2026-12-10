// 코퍼스 입력: 붙여넣기 + 파일 업로드(txt/docx/hwpx/pdf) + 모델/분석 진행률 (1-1, 2-8, 3-2)
import { useState, type ChangeEvent, type DragEvent } from 'react';
import { useCorpusStore } from './useCorpusStore';
import { ingestPastedText } from './ingest/txt';
import { FILE_ACCEPT, ingestFile } from './ingest';
import { SamplePicker } from './SamplePicker';

interface StagedFile {
  id: string;
  title: string;
  text: string;
  size: number;
  fileName: string;
}

export function CorpusInput() {
  const [text, setText] = useState('');
  const [stagedFiles, setStagedFiles] = useState<StagedFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  /** 분석 요청이 모델 준비를 기다리는 중 — 중복 클릭을 막고 기다리는 이유를 보여 준다 */
  const [submitting, setSubmitting] = useState(false);

  const status = useCorpusStore((s) => s.status);
  const modelState = useCorpusStore((s) => s.modelState);
  const modelProgress = useCorpusStore((s) => s.modelProgress);
  const analysisProgress = useCorpusStore((s) => s.analysisProgress);
  const corpusSource = useCorpusStore((s) => s.corpusSource);
  const analyze = useCorpusStore((s) => s.analyze);
  const setInputError = useCorpusStore((s) => s.setInputError);

  const analyzing = status === 'analyzing';

  const handleAnalyzeClick = async () => {
    // 붙여넣은 텍스트가 첫 번째로 가도록 순서 배치 (테스트 단언 대응)
    const docsToAnalyze: { id: string; title: string; text: string }[] = [];
    if (text.trim().length > 0) {
      docsToAnalyze.push(ingestPastedText(text));
    }
    docsToAnalyze.push(...stagedFiles.map(f => ({ id: f.id, title: f.title, text: f.text })));

    if (docsToAnalyze.length === 0 || submitting) return;

    setSubmitting(true);
    try {
      await analyze(docsToAnalyze);
      // 분석 성공 시에만 입력 초기화 — 모델 로딩·분석이 실패하면 입력을 남겨 다시 시도할 수 있게 한다
      if (useCorpusStore.getState().error === null) {
        setStagedFiles([]);
        setText('');
      }
    } catch {
      // 에러는 스토어 내부에서 핸들링됨
    } finally {
      setSubmitting(false);
    }
  };

  const processFiles = async (files: File[]) => {
    const validDocs: StagedFile[] = [];
    const errors: string[] = [];

    for (const file of files) {
      try {
        const doc = await ingestFile(file);
        validDocs.push({
          ...doc,
          size: file.size,
          fileName: file.name,
        });
      } catch (error) {
        const baseMsg = error instanceof Error ? error.message : '알 수 없는 오류';
        errors.push(`[${file.name}] ${baseMsg}`);
      }
    }

    if (validDocs.length > 0) {
      setStagedFiles((prev) => [...prev, ...validDocs]);
    }
    if (errors.length > 0) {
      setInputError(errors.join('\n'));
    }
  };

  const handleFiles = (e: ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])];
    e.target.value = ''; // 같은 파일 재선택 허용
    if (files.length === 0) return;
    void processFiles(files);
  };

  const handleDragOver = (e: DragEvent<HTMLTextAreaElement>) => {
    e.preventDefault();
    if (!analyzing) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLTextAreaElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (analyzing) return;
    const files = [...(e.dataTransfer.files ?? [])];
    if (files.length === 0) return;
    void processFiles(files);
  };

  const removeStagedFile = (id: string) => {
    setStagedFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const getFileExtension = (filename: string) => {
    const parts = filename.split('.');
    return parts.length > 1 ? parts.pop()?.toUpperCase() || 'TXT' : 'TXT';
  };

  const downloadPercent =
    modelProgress && modelProgress.totalBytes > 0
      ? Math.round((modelProgress.loadedBytes / modelProgress.totalBytes) * 100)
      : 0;

  const hasInput = text.trim().length > 0 || stagedFiles.length > 0;

  return (
    <section className="corpus-input" aria-label="텍스트 입력">
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        placeholder="분석할 한국어 텍스트를 붙여넣거나 파일을 여기에 끌어다 놓으세요 (Drag & Drop)"
        rows={4}
        aria-label="분석할 텍스트"
        disabled={analyzing}
        className={isDragging ? 'is-dragging' : ''}
      />
      
      {stagedFiles.length > 0 ? (
        <div className="staged-files-container">
          <p className="staged-files-title">업로드 대기 중인 문서 ({stagedFiles.length}개)</p>
          <div className="staged-files-list">
            {stagedFiles.map((file) => {
              const ext = getFileExtension(file.fileName);
              return (
                <div key={file.id} className="staged-file-card">
                  <div className="staged-file-info">
                    <span className="staged-file-name" title={file.fileName}>{file.fileName}</span>
                    <span className="staged-file-size">{ext} · {formatSize(file.size)}</span>
                  </div>
                  <button
                    type="button"
                    className="staged-file-remove"
                    onClick={() => removeStagedFile(file.id)}
                    aria-label={`${file.fileName} 대기 목록에서 제거`}
                  >
                    &times;
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="corpus-input-actions">
        <button
          type="button"
          className="primary"
          onClick={() => void handleAnalyzeClick()}
          disabled={analyzing || submitting || !hasInput}
        >
          {analyzing
            ? `분석 중 ${Math.round(analysisProgress * 100)}%`
            : submitting && modelState !== 'ready'
              ? '엔진 준비 중…'
              : stagedFiles.length > 0
                ? `분석하기 (파일 ${stagedFiles.length}개)`
                : '분석하기'}
        </button>
        <label className="file-label">
          파일 선택 (.txt .docx .hwpx .pdf)
          <input
            type="file"
            aria-label="파일 추가"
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
          아래는 예시 분석 결과(김유정 「동백꽃」)입니다. 텍스트를 입력하거나 업로드하면 내 분석으로
          바뀝니다.
        </p>
      ) : null}
    </section>
  );
}
