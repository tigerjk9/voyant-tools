// 빈도·TTR·구간 분포 통계 (순수 함수) — AC-1, 2.4 설계 결정(단일/다중 구간 모드)
import type {
  AnalyzedCorpus,
  AnalyzedDocument,
  AnalyzedToken,
  CorpusSummary,
  TermCount,
  TokenFilterOptions,
  TrendPoint,
} from './types';
import { filterTokens } from './tokenize';

/** 코퍼스 전체 표시형 빈도 (내림차순) */
export function termFrequencies(
  corpus: AnalyzedCorpus,
  options: TokenFilterOptions,
): TermCount[] {
  const counts = new Map<string, number>();
  for (const doc of corpus.documents) {
    for (const token of filterTokens(doc.tokens, options)) {
      counts.set(token.form, (counts.get(token.form) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([term, count]) => ({ term, count }))
    .sort((a, b) => b.count - a.count || a.term.localeCompare(b.term, 'ko'));
}

export function topTerms(
  corpus: AnalyzedCorpus,
  options: TokenFilterOptions,
  n: number,
): TermCount[] {
  return termFrequencies(corpus, options).slice(0, n);
}

function uniqueCount(tokens: readonly AnalyzedToken[]): number {
  const set = new Set<string>();
  for (const t of tokens) set.add(t.form);
  return set.size;
}

/** 코퍼스 요약 통계 (요약 패널) */
export function corpusSummary(
  corpus: AnalyzedCorpus,
  options: TokenFilterOptions,
  topN = 5,
): CorpusSummary {
  const perDocument = corpus.documents.map((doc) => {
    const tokens = filterTokens(doc.tokens, options);
    const unique = uniqueCount(tokens);
    return {
      title: doc.title,
      totalTokens: tokens.length,
      uniqueTerms: unique,
      ttr: tokens.length === 0 ? 0 : unique / tokens.length,
    };
  });

  const allFiltered = corpus.documents.flatMap((doc) => filterTokens(doc.tokens, options));
  const unique = uniqueCount(allFiltered);
  return {
    documentCount: corpus.documents.length,
    totalTokens: allFiltered.length,
    uniqueTerms: unique,
    ttr: allFiltered.length === 0 ? 0 : unique / allFiltered.length,
    topTerms: topTerms(corpus, options, topN),
    perDocument,
  };
}

export const SINGLE_DOC_SEGMENTS = 10;

/**
 * 단일 문서 모드: 문서를 원문 길이 기준 N등분한 구간별 선택 단어 분포 (Voyant 동작 계승).
 * 분모(total)는 해당 구간의 필터 통과 토큰 수.
 */
export function singleDocumentTrend(
  doc: AnalyzedDocument,
  term: string,
  options: TokenFilterOptions,
  segments = SINGLE_DOC_SEGMENTS,
): TrendPoint[] {
  const textLength = Math.max(doc.text.length, 1);
  const points = Array.from({ length: segments }, (_, i) => ({
    label: String(i + 1),
    count: 0,
    total: 0,
  }));
  for (const token of filterTokens(doc.tokens, options)) {
    const idx = Math.min(Math.floor((token.position / textLength) * segments), segments - 1);
    points[idx].total += 1;
    if (token.form === term) points[idx].count += 1;
  }
  return points;
}

/** 다중 문서 모드: 문서 1개 = 1포인트 (문서 간 비교) */
export function multiDocumentTrend(
  corpus: AnalyzedCorpus,
  term: string,
  options: TokenFilterOptions,
): TrendPoint[] {
  return corpus.documents.map((doc) => {
    const tokens = filterTokens(doc.tokens, options);
    return {
      label: doc.title,
      count: tokens.filter((t) => t.form === term).length,
      total: tokens.length,
    };
  });
}

/** 코퍼스 구성에 맞는 추이 모드를 골라 계산한다 (2.4 설계 결정). */
export function trendForTerm(
  corpus: AnalyzedCorpus,
  term: string,
  options: TokenFilterOptions,
): { mode: 'single' | 'multi'; points: TrendPoint[] } {
  if (corpus.documents.length === 1) {
    return { mode: 'single', points: singleDocumentTrend(corpus.documents[0], term, options) };
  }
  return { mode: 'multi', points: multiDocumentTrend(corpus, term, options) };
}
