// 문서 비교 (4-4) — 두 문서의 상대빈도 나란히 비교
import type { AnalyzedCorpus, TokenFilterOptions } from './types';
import { filterTokens } from './tokenize';

export interface CompareRow {
  readonly term: string;
  readonly aCount: number;
  readonly bCount: number;
  /** 1000토큰당 상대빈도 */
  readonly aRel: number;
  readonly bRel: number;
}

function docFrequencies(
  corpus: AnalyzedCorpus,
  docIndex: number,
  options: TokenFilterOptions,
): { counts: Map<string, number>; total: number } {
  const tokens = filterTokens(corpus.documents[docIndex].tokens, options);
  const counts = new Map<string, number>();
  for (const t of tokens) {
    counts.set(t.form, (counts.get(t.form) ?? 0) + 1);
  }
  return { counts, total: tokens.length };
}

/** 두 문서의 합산 빈도 상위 topN 단어를 상대빈도로 비교한다. */
export function compareDocuments(
  corpus: AnalyzedCorpus,
  aIndex: number,
  bIndex: number,
  options: TokenFilterOptions,
  topN = 20,
): CompareRow[] {
  const a = docFrequencies(corpus, aIndex, options);
  const b = docFrequencies(corpus, bIndex, options);
  const terms = new Set([...a.counts.keys(), ...b.counts.keys()]);
  const rows: CompareRow[] = [];
  for (const term of terms) {
    const aCount = a.counts.get(term) ?? 0;
    const bCount = b.counts.get(term) ?? 0;
    rows.push({
      term,
      aCount,
      bCount,
      aRel: a.total === 0 ? 0 : (aCount / a.total) * 1000,
      bRel: b.total === 0 ? 0 : (bCount / b.total) * 1000,
    });
  }
  return rows
    .sort((x, y) => y.aCount + y.bCount - (x.aCount + x.bCount) || x.term.localeCompare(y.term, 'ko'))
    .slice(0, topN);
}
