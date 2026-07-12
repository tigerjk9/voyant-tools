// 리더 패널 — 원문 + 선택 단어 하이라이트 (2-6)
// 하이라이트는 Kiwi position/length 범위 기반. form 문자열 매칭 금지 (융합 음절 대응).
import { useEffect, useMemo, useRef } from 'react';
import { Panel } from '../../shared/Panel';
import { useCorpusStore } from '../../corpus/useCorpusStore';
import { buildSegments } from './readerSegments';

export function ReaderPanel() {
  const corpus = useCorpusStore((s) => s.corpus);
  const selectedTerm = useCorpusStore((s) => s.selectedTerm);
  const readerTarget = useCorpusStore((s) => s.readerTarget);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  const docSegments = useMemo(
    () => corpus?.documents.map((doc) => buildSegments(doc, selectedTerm)) ?? [],
    [corpus, selectedTerm],
  );

  useEffect(() => {
    if (!readerTarget || !bodyRef.current) return;
    const el = bodyRef.current.querySelector(
      `[data-pos="${readerTarget.docIndex}-${readerTarget.position}"]`,
    );
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }, [readerTarget]);

  if (!corpus) return null;

  return (
    <Panel title="리더" gridArea="reader" bodyFocusable>
      <div ref={bodyRef} className="reader-body" data-testid="reader">
        {corpus.documents.map((doc, docIndex) => (
          <article key={doc.id} className="reader-doc">
            {corpus.documents.length > 1 ? <h3>{doc.title}</h3> : null}
            <p className="reader-text">
              {docSegments[docIndex]?.map((seg) =>
                seg.highlighted ? (
                  <mark
                    key={seg.position}
                    data-pos={`${docIndex}-${seg.position}`}
                    className="reader-highlight"
                  >
                    {seg.text}
                  </mark>
                ) : (
                  seg.text
                ),
              )}
            </p>
          </article>
        ))}
      </div>
    </Panel>
  );
}
