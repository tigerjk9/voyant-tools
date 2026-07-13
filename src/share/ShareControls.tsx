// 공유 컨트롤 (4-1): 프로젝트 파일 저장/열기 + URL 공유 + Web Share
import { useState, type ChangeEvent } from 'react';
import { useCorpusStore } from '../corpus/useCorpusStore';
import { buildProject, parseProject, projectToBlob } from './projectFile';
import { encodeShareHash } from './urlShare';
import { downloadBlob } from '../shared/download';

/** 막다른 문장 대신, 대안 행동(파일 저장)을 그 자리에서 누를 수 있게 한다 */
interface Notice {
  tone: 'ok' | 'warn' | 'error';
  text: string;
  offerSave?: boolean;
}

export function ShareControls() {
  const corpus = useCorpusStore((s) => s.corpus);
  const filterMode = useCorpusStore((s) => s.filterMode);
  const stopwords = useCorpusStore((s) => s.stopwords);
  const topN = useCorpusStore((s) => s.topN);
  const selectedTerm = useCorpusStore((s) => s.selectedTerm);
  const importProject = useCorpusStore((s) => s.importProject);
  const setInputError = useCorpusStore((s) => s.setInputError);
  const [notice, setNotice] = useState<Notice | null>(null);

  if (!corpus) return null;

  const totalChars = corpus.documents.reduce((n, d) => n + d.text.length, 0);

  const currentProject = () =>
    buildProject({
      documents: corpus.documents.map((d) => ({ id: d.id, title: d.title, text: d.text })),
      filterMode,
      stopwords,
      topN,
      selectedTerm,
    });

  const saveProject = () => {
    downloadBlob(projectToBlob(currentProject()), '글눈-프로젝트.json');
    setNotice({ tone: 'ok', text: '프로젝트 파일을 내려받았습니다. 이 파일을 보내면 됩니다.' });
  };

  const openProject = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const parsed = parseProject(await file.text());
    if (!parsed.ok) {
      setInputError(parsed.message);
      return;
    }
    void importProject(parsed.project);
  };

  const shareLink = async () => {
    const link = encodeShareHash(currentProject());

    if (link.kind === 'too-long') {
      setNotice({
        tone: 'error',
        text: `원문 ${totalChars.toLocaleString('ko-KR')}자는 링크 하나에 담기 어렵습니다. 프로젝트 파일로 보내 주세요.`,
        offerSave: true,
      });
      return;
    }

    // 브라우저는 견디지만 카카오톡·문자 등 수신 앱이 잘라낼 수 있는 길이
    const longWarning: Notice = {
      tone: 'warn',
      text: '링크가 깁니다. 카카오톡·문자에서는 잘릴 수 있으니, 링크가 열리지 않으면 프로젝트 파일로 보내 주세요.',
      offerSave: true,
    };

    const url = `${location.origin}${location.pathname}${link.hash}`;

    // 모바일: Web Share API, 미지원 브라우저는 클립보드 폴백 (4-1 ③)
    if (
      typeof navigator.share === 'function' &&
      (!navigator.canShare || navigator.canShare({ url }))
    ) {
      try {
        await navigator.share({ title: '글눈 분석', url });
        setNotice(link.kind === 'long' ? longWarning : null);
        return;
      } catch {
        // 사용자가 취소 — 폴백 진행 안 함
        return;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setNotice(
        link.kind === 'long'
          ? { ...longWarning, text: `공유 링크를 복사했습니다. ${longWarning.text}` }
          : { tone: 'ok', text: '공유 링크를 클립보드에 복사했습니다.' },
      );
    } catch {
      setNotice({
        tone: 'error',
        text: '클립보드 복사가 차단됐습니다. 프로젝트 파일로 보내 주세요.',
        offerSave: true,
      });
    }
  };

  return (
    <>
      <button type="button" onClick={saveProject}>
        프로젝트 저장
      </button>
      <label className="file-label-inline">
        프로젝트 열기
        <input type="file" accept=".json,application/json" onChange={(e) => void openProject(e)} />
      </label>
      <button type="button" onClick={() => void shareLink()}>
        링크 공유
      </button>
      {notice ? (
        <div className={`share-notice share-notice--${notice.tone}`} role="status">
          <span className="share-notice-text">{notice.text}</span>
          {notice.offerSave ? (
            <button type="button" className="share-notice-action" onClick={saveProject}>
              프로젝트 파일 저장
            </button>
          ) : null}
          <button
            type="button"
            className="share-notice-close"
            aria-label="알림 닫기"
            onClick={() => setNotice(null)}
          >
            ✕
          </button>
        </div>
      ) : null}
    </>
  );
}
