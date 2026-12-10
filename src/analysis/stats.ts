// 빈도·TTR·구간 분포 통계 (순수 함수) — AC-1, 2.4 설계 결정(단일/다중 구간 모드)
// 전수 집계는 TokenTable 인덱스 직접 접근(무할당)으로 순회한다 — 67만 토큰 렌더 비용 억제.
import type {
  AnalyzedCorpus,
  AnalyzedDocument,
  CorpusSummary,
  TermCount,
  TokenFilterOptions,
  TrendPoint,
} from './types';
import { matchesPosFilter } from './tokenize';
import type { TokenTable } from './tokenTable';

/** 필터 통과 토큰을 객체 생성 없이 인덱스로 순회한다 (전수 집계 핫패스 공용) */
function eachFiltered(
  tokens: TokenTable,
  options: TokenFilterOptions,
  fn: (form: string, index: number) => void,
): void {
  for (let i = 0; i < tokens.length; i++) {
    if (!matchesPosFilter(tokens.tag(i), options.mode)) continue;
    const form = tokens.form(i);
    if (options.stopwords.has(form)) continue;
    fn(form, i);
  }
}

/** 코퍼스 전체 표시형 빈도 (내림차순) */
export function termFrequencies(
  corpus: AnalyzedCorpus,
  options: TokenFilterOptions,
): TermCount[] {
  const counts = new Map<string, number>();
  for (const doc of corpus.documents) {
    eachFiltered(doc.tokens, options, (form) => {
      counts.set(form, (counts.get(form) ?? 0) + 1);
    });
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

/** 코퍼스 요약 통계 (요약 패널) */
export function corpusSummary(
  corpus: AnalyzedCorpus,
  options: TokenFilterOptions,
  topN = 5,
): CorpusSummary {
  const corpusUnique = new Set<string>();
  let corpusTotal = 0;
  const perDocument = corpus.documents.map((doc) => {
    const docUnique = new Set<string>();
    let docTotal = 0;
    eachFiltered(doc.tokens, options, (form) => {
      docUnique.add(form);
      corpusUnique.add(form);
      docTotal += 1;
    });
    corpusTotal += docTotal;
    return {
      id: doc.id,
      title: doc.title,
      totalTokens: docTotal,
      uniqueTerms: docUnique.size,
      ttr: docTotal === 0 ? 0 : docUnique.size / docTotal,
    };
  });

  return {
    documentCount: corpus.documents.length,
    totalTokens: corpusTotal,
    uniqueTerms: corpusUnique.size,
    ttr: corpusTotal === 0 ? 0 : corpusUnique.size / corpusTotal,
    topTerms: topTerms(corpus, options, topN),
    perDocument,
  };
}

export interface DistinctiveTerm {
  readonly term: string;
  readonly count: number;
  readonly score: number;
}

/**
 * 문서별 특징 단어 — Voyant Summary의 "distinctive words" 대응 (TF-IDF).
 * 다른 문서에는 드물고 해당 문서에 잦은 단어를 골라낸다. 문서 2개 이상일 때만 의미가 있다.
 */
export function distinctiveTermsPerDocument(
  corpus: AnalyzedCorpus,
  options: TokenFilterOptions,
  topN = 5,
): { title: string; terms: DistinctiveTerm[] }[] {
  const n = corpus.documents.length;
  if (n < 2) return [];
  const docCounts = corpus.documents.map((doc) => {
    const counts = new Map<string, number>();
    eachFiltered(doc.tokens, options, (form) => {
      counts.set(form, (counts.get(form) ?? 0) + 1);
    });
    return counts;
  });
  const documentFrequency = new Map<string, number>();
  for (const counts of docCounts) {
    for (const term of counts.keys()) {
      documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1);
    }
  }
  return corpus.documents.map((doc, i) => ({
    title: doc.title,
    terms: [...docCounts[i].entries()]
      .map(([term, count]) => ({
        term,
        count,
        score: count * Math.log(n / (documentFrequency.get(term) ?? 1)),
      }))
      .filter((t) => t.score > 0)
      .sort((a, b) => b.score - a.score || a.term.localeCompare(b.term, 'ko'))
      .slice(0, topN),
  }));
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
  eachFiltered(doc.tokens, options, (form, i) => {
    const idx = Math.min(
      Math.floor((doc.tokens.position(i) / textLength) * segments),
      segments - 1,
    );
    points[idx].total += 1;
    if (form === term) points[idx].count += 1;
  });
  return points;
}

/** 다중 문서 모드: 문서 1개 = 1포인트 (문서 간 비교) */
export function multiDocumentTrend(
  corpus: AnalyzedCorpus,
  term: string,
  options: TokenFilterOptions,
): TrendPoint[] {
  return corpus.documents.map((doc) => {
    let count = 0;
    let total = 0;
    eachFiltered(doc.tokens, options, (form) => {
      total += 1;
      if (form === term) count += 1;
    });
    return { label: doc.title, count, total };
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
