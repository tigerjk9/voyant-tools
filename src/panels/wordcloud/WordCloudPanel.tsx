// 워드클라우드 패널 (Cirrus 대응) — 클릭 시 전역 선택 갱신 (AC-4)
import { useEffect, useMemo, useRef, useState } from 'react';
import { Panel } from '../../shared/Panel';
import { useCorpusStore } from '../../corpus/useCorpusStore';
import { topTerms } from '../../analysis/stats';
import {
  CLOUD_FONT,
  computeCloudLayout,
  useCoarsePointer,
  useFontsReady,
  type CloudLayout,
} from './useWordCloudLayout';
import { svgToPngBlob } from '../../export/wordcloudPng';
import { downloadBlob } from '../../shared/download';

const TOP_N_CHOICES = [25, 50, 100] as const;

/** 크기를 8px 격자로 반올림 — 모바일 URL바 여닫힘 같은 1~7px 흔들림으로 재배치하지 않는다 */
const SIZE_STEP = 8;
/** 리사이즈가 멎은 뒤에만 재배치 (드래그·회전 중 연속 재계산 방지) */
const SETTLE_MS = 120;

function useContainerSize(): [React.RefObject<HTMLDivElement | null>, { w: number; h: number }] {
  const ref = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const measured = useRef(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const commit = (rect: { width: number; height: number }) => {
      const w = Math.floor(rect.width / SIZE_STEP) * SIZE_STEP;
      const h = Math.floor(rect.height / SIZE_STEP) * SIZE_STEP;
      measured.current = true;
      setSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect) return;
      clearTimeout(timer);
      // 첫 측정만 즉시 반영하고, 이후 변화는 멎을 때까지 기다린다
      if (!measured.current) commit(rect);
      else timer = setTimeout(() => commit(rect), SETTLE_MS);
    });
    observer.observe(el);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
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
  const touch = useCoarsePointer();
  const [containerRef, { w, h }] = useContainerSize();
  const [layout, setLayout] = useState<CloudLayout>({ words: [], omitted: 0 });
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
    // 진행 중이던 배치를 실제로 멈춘다 — 플래그만 두면 옛 레이아웃이 계속 CPU를 태운다
    const controller = new AbortController();
    computeCloudLayout(terms, w, h, { touch }, controller.signal).then((result) => {
      if (!controller.signal.aborted) setLayout(result);
    });
    return () => controller.abort();
  }, [fontsReady, terms, w, h, touch]);

  return (
    <Panel
      title="워드클라우드"
      gridArea="wordcloud"
      bodyClassName="panel-body--cloud"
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
              {layout.words.map((word) => {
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
      {layout.omitted > 0 ? (
        // 조용히 떨어뜨리지 않고 알린다 — 좁은 화면에서 단어가 사라진 것처럼 보이던 문제
        <p className="wordcloud-note" data-testid="wordcloud-omitted">
          화면이 좁아 상위 {layout.words.length}개만 표시 (요청 {terms.length}개)
        </p>
      ) : null}
    </Panel>
  );
}
