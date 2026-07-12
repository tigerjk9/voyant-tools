// 연어(Collocates) 분석 (4-3) — 선택 단어 주변 ±N 내용어 공기 빈도 (TermsBerry 대응)
import type { AnalyzedCorpus, TermCount, TokenFilterOptions } from './types';
import { filterTokens } from './tokenize';

export const DEFAULT_COLLOCATE_WINDOW = 5;

/**
 * 선택 단어와 같은 창(window) 안에 나타나는 내용어를 센다.
 * 창 단위는 "필터 통과 토큰" 기준 ±windowSize — 조사·어미를 건너뛰고 실질 이웃만 본다.
 */
export function collocatesForTerm(
  corpus: AnalyzedCorpus,
  term: string,
  options: TokenFilterOptions,
  windowSize = DEFAULT_COLLOCATE_WINDOW,
  topN = 30,
): TermCount[] {
  const counts = new Map<string, number>();
  for (const doc of corpus.documents) {
    const tokens = filterTokens(doc.tokens, options);
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].form !== term) continue;
      const from = Math.max(0, i - windowSize);
      const to = Math.min(tokens.length - 1, i + windowSize);
      for (let j = from; j <= to; j++) {
        if (j === i) continue;
        const neighbor = tokens[j].form;
        if (neighbor === term) continue;
        counts.set(neighbor, (counts.get(neighbor) ?? 0) + 1);
      }
    }
  }
  return [...counts.entries()]
    .map(([t, count]) => ({ term: t, count }))
    .sort((a, b) => b.count - a.count || a.term.localeCompare(b.term, 'ko'))
    .slice(0, topN);
}
