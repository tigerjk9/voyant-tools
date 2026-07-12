// d3-cloud 래퍼 — 유지보수 정체 라이브러리이므로 이 모듈로 격리해 교체 가능하게 유지 (2.3)
import { useEffect, useState } from 'react';
import cloud from 'd3-cloud';
import type { TermCount } from '../../analysis/types';

/** 측정(canvas)과 렌더(SVG)에 동일하게 쓰는 폰트 스택 — 불일치가 1순위 실패 모드 (2.3) */
export const CLOUD_FONT = 'Pretendard, "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';

export interface CloudWord {
  text: string;
  count: number;
  size: number;
  x: number;
  y: number;
  rotate: number;
}

const MIN_FONT = 12;

/** 회전은 0°/90°만 — 작은 한글의 기울임 가독성 저하 방지 (2.3). 결정적 선택. */
function rotationFor(term: string): number {
  let h = 0;
  for (let i = 0; i < term.length; i++) h = (h * 31 + term.charCodeAt(i)) | 0;
  return Math.abs(h) % 10 < 2 ? 90 : 0;
}

function sizeScale(count: number, min: number, max: number, maxFont: number): number {
  if (max === min) return (MIN_FONT + maxFont) / 2;
  const t = (Math.sqrt(count) - Math.sqrt(min)) / (Math.sqrt(max) - Math.sqrt(min));
  return MIN_FONT + t * (maxFont - MIN_FONT);
}

interface LayoutWord extends cloud.Word {
  count: number;
}

function runLayout(
  terms: readonly TermCount[],
  width: number,
  height: number,
  maxFont: number,
): Promise<CloudWord[]> {
  return new Promise((resolve) => {
    const min = terms[terms.length - 1]?.count ?? 1;
    const max = terms[0]?.count ?? 1;
    cloud<LayoutWord>()
      .size([width, height])
      .words(terms.map((t) => ({ text: t.term, count: t.count })))
      .padding(2)
      .font(CLOUD_FONT)
      .fontWeight(700)
      .fontSize((d) => sizeScale(d.count, min, max, maxFont))
      .rotate((d) => rotationFor(d.text ?? ''))
      .on('end', (words) => {
        resolve(
          words.map((w) => ({
            text: w.text ?? '',
            count: w.count,
            size: w.size ?? MIN_FONT,
            x: w.x ?? 0,
            y: w.y ?? 0,
            rotate: w.rotate ?? 0,
          })),
        );
      })
      .start();
  });
}

/**
 * 요청한 단어가 전부 배치될 때까지 최대 폰트를 줄여가며 재레이아웃한다 (2-2 "탈락 0" 완료 기준).
 * d3-cloud는 스프라이트에 안 들어가는 단어를 조용히 떨어뜨리므로 개수 비교로 감지한다.
 */
export async function computeCloudLayout(
  terms: readonly TermCount[],
  width: number,
  height: number,
): Promise<CloudWord[]> {
  if (terms.length === 0 || width <= 0 || height <= 0) return [];
  let maxFont = Math.min(72, Math.floor(height / 4), Math.floor(width / 6));
  for (;;) {
    const words = await runLayout(terms, width, height, maxFont);
    if (words.length >= terms.length || maxFont <= MIN_FONT + 2) {
      return words;
    }
    maxFont = Math.max(MIN_FONT + 2, Math.floor(maxFont * 0.82));
  }
}

/** 한글 글리프가 포함된 폰트 로딩을 기다린 뒤에만 true — 폴백 스프라이트 오염 방지 게이트 */
export function useFontsReady(): boolean {
  // 폰트 API가 없는 환경(jsdom 등)은 게이트를 생략한다
  const [ready, setReady] = useState(() => typeof document === 'undefined' || !document.fonts);
  useEffect(() => {
    if (ready) return;
    let cancelled = false;
    Promise.all([
      document.fonts.load(`700 32px ${CLOUD_FONT}`, '가나다라마바사'),
      document.fonts.ready,
    ]).then(() => {
      if (!cancelled) setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [ready]);
  return ready;
}
