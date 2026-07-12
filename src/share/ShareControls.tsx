// 공유 컨트롤 (4-1): 프로젝트 파일 저장/열기 + 소형 텍스트 URL 공유 + Web Share
import { useState, type ChangeEvent } from 'react';
import { useCorpusStore } from '../corpus/useCorpusStore';
import { buildProject, parseProject, projectToBlob } from './projectFile';
import { encodeShareHash } from './urlShare';
import { downloadBlob } from '../shared/download';

export function ShareControls() {
  const corpus = useCorpusStore((s) => s.corpus);
  const filterMode = useCorpusStore((s) => s.filterMode);
  const stopwords = useCorpusStore((s) => s.stopwords);
  const topN = useCorpusStore((s) => s.topN);
  const selectedTerm = useCorpusStore((s) => s.selectedTerm);
  const importProject = useCorpusStore((s) => s.importProject);
  const setInputError = useCorpusStore((s) => s.setInputError);
  const [notice, setNotice] = useState<string | null>(null);

  if (!corpus) return null;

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
    const hash = encodeShareHash(currentProject());
    if (!hash) {
      setNotice(
        '텍스트가 길어 링크에 담을 수 없습니다. "프로젝트 저장"으로 파일을 내려받아 공유해 주세요.',
      );
      return;
    }
    const url = `${location.origin}${location.pathname}${hash}`;
    // 모바일: Web Share API, 미지원 브라우저는 클립보드 폴백 (4-1 ③)
    if (typeof navigator.share === 'function' && (!navigator.canShare || navigator.canShare({ url }))) {
      try {
        await navigator.share({ title: '글눈 분석', url });
        return;
      } catch {
        // 사용자가 취소 — 폴백 진행 안 함
        return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setNotice('공유 링크를 클립보드에 복사했습니다.');
    } catch {
      setNotice(`공유 링크: ${url}`);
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
        <span className="share-notice" role="status">
          {notice}
        </span>
      ) : null}
    </>
  );
}
