// 워드클라우드 패널 (Cirrus 대응) — 클릭 시 전역 선택 갱신 (AC-4)
import { useEffect, useMemo, useRef, useState } from 'react';
import { Panel } from '../../shared/Panel';
import { useCorpusStore } from '../../corpus/useCorpusStore';
import { topTerms } from '../../analysis/stats';
import {
  CLOUD_FONT,
  computeCloudLayout,
  useFontsReady,
  type CloudWord,
} from './useWordCloudLayout';
import { svgToPngBlob } from '../../export/wordcloudPng';
import { downloadBlob } from '../../shared/download';

const TOP_N_CHOICES = [25, 50, 100] as const;

function useContainerSize(): [React.RefObject<HTMLDivElement | null>, { w: number; h: number }] {
  const ref = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect) setSize({ w: Math.floor(rect.width), h: Math.floor(rect.height) });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, size];
}

export function WordCloudPanel() {
  const corpus = useCorpusStore((s) => s.corpus);
  const filterMode = useCorpusStore((s) => s.filterMode);
  const stopwords = useCorpusStore((s) => s.stopwords);
  const topN = useCorpusStore((s) => s.topN);
  const setTopN = useCorpusStore((s) => s.setTopN);
  const selectedTerm = useCorpusStore((s) => s.selectedTerm);
  const selectTerm = useCorpusStore((s) => s.selectTerm);

  const fontsReady = useFontsReady();
  const [containerRef, { w, h }] = useContainerSize();
  const [words, setWords] = useState<CloudWord[]>([]);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const exportPng = async () => {
    if (!svgRef.current) return;
    try {
      downloadBlob(await svgToPngBlob(svgRef.current), '글눈-워드클라우드.png');
    } catch (error) {
      console.error('PNG 내보내기 실패:', error);
    }
  };

  const terms = useMemo(() => {
    if (!corpus) return [];
    return topTerms(corpus, { mode: filterMode, stopwords }, topN);
  }, [corpus, filterMode, stopwords, topN]);

  useEffect(() => {
    // 폰트 로딩 전에는 레이아웃을 계산하지 않는다 (2-2 게이트)
    if (!fontsReady || w === 0 || h === 0 || terms.length === 0) return;
    let cancelled = false;
    computeCloudLayout(terms, w, h).then((result) => {
      if (!cancelled) setWords(result);
    });
    return () => {
      cancelled = true;
    };
  }, [fontsReady, terms, w, h]);

  return (
    <Panel
      title="워드클라우드"
      gridArea="wordcloud"
      toolbar={
        <>
          <label className="toolbar-label">
            상위{' '}
            <select
              value={topN}
              onChange={(e) => setTopN(Number(e.target.value))}
              aria-label="표시 단어 수"
            >
              {TOP_N_CHOICES.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>{' '}
          <button type="button" className="toolbar-button" onClick={() => void exportPng()}>
            PNG
          </button>
        </>
      }
    >
      <div ref={containerRef} className="wordcloud-container" data-testid="wordcloud">
        {terms.length === 0 ? (
          <p className="panel-empty">표시할 단어가 없습니다.</p>
        ) : (
          <svg ref={svgRef} width={w} height={h} role="group" aria-label="단어 빈도 워드클라우드">
            <g transform={`translate(${w / 2},${h / 2})`}>
              {words.map((word) => {
                const toggle = () => selectTerm(selectedTerm === word.text ? null : word.text);
                return (
                  <text
                    key={word.text}
                    className={`cloud-word${selectedTerm === word.text ? ' is-selected' : ''}`}
                    textAnchor="middle"
                    transform={`translate(${word.x},${word.y}) rotate(${word.rotate})`}
                    style={{ fontSize: word.size, fontFamily: CLOUD_FONT, fontWeight: 700 }}
                    role="button"
                    tabIndex={0}
                    aria-label={`${word.text} ${word.count}회`}
                    onClick={toggle}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        toggle();
                      }
                    }}
                  >
                    <title>{`${word.text}: ${word.count}회`}</title>
                    {word.text}
                  </text>
                );
              })}
            </g>
          </svg>
        )}
      </div>
    </Panel>
  );
}
