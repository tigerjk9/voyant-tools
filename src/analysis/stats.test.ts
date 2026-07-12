import {
  corpusSummary,
  distinctiveTermsPerDocument,
  multiDocumentTrend,
  singleDocumentTrend,
  termFrequencies,
  trendForTerm,
} from './stats';
import { toAnalyzedToken } from './tokenize';
import { TokenTable } from './tokenTable';
import type { AnalyzedCorpus, AnalyzedDocument, TokenFilterOptions } from './types';

const NO_FILTER: TokenFilterOptions = { mode: 'content', stopwords: new Set() };

// 스파이크 §5 실측 픽스처: "학교가 학교를 학교에서"
const 학교_TEXT = '학교가 학교를 학교에서';
const 학교_TOKENS = [
  { str: '학교', tag: 'NNG', position: 0, length: 2 },
  { str: '가', tag: 'JKS', position: 2, length: 1 },
  { str: '학교', tag: 'NNG', position: 4, length: 2 },
  { str: '를', tag: 'JKO', position: 6, length: 1 },
  { str: '학교', tag: 'NNG', position: 8, length: 2 },
  { str: '에서', tag: 'JKB', position: 10, length: 2 },
].map(toAnalyzedToken);

function makeDoc(text: string, tokens: typeof 학교_TOKENS, title = '문서'): AnalyzedDocument {
  return { id: title, title, text, tokens: TokenTable.fromTokens(tokens) };
}

function makeCorpus(...docs: AnalyzedDocument[]): AnalyzedCorpus {
  return { documents: docs, modelVersion: 'test' };
}

describe('termFrequencies (AC-1)', () => {
  it('"학교가 학교를 학교에서" → 학교=3 으로 집계한다 (어절 3개가 아님)', () => {
    const corpus = makeCorpus(makeDoc(학교_TEXT, 학교_TOKENS));
    const freq = termFrequencies(corpus, NO_FILTER);
    expect(freq).toEqual([{ term: '학교', count: 3 }]);
  });

  it('불용어를 빈도에서 제외한다', () => {
    const corpus = makeCorpus(makeDoc(학교_TEXT, 학교_TOKENS));
    const freq = termFrequencies(corpus, { mode: 'content', stopwords: new Set(['학교']) });
    expect(freq).toEqual([]);
  });

  it('여러 문서의 빈도를 합산하고 내림차순 정렬한다', () => {
    const tokens2 = [
      { str: '학교', tag: 'NNG', position: 0, length: 2 },
      { str: '바다', tag: 'NNG', position: 3, length: 2 },
      { str: '바다', tag: 'NNG', position: 6, length: 2 },
      { str: '바다', tag: 'NNG', position: 9, length: 2 },
      { str: '바다', tag: 'NNG', position: 12, length: 2 },
    ].map(toAnalyzedToken);
    const corpus = makeCorpus(
      makeDoc(학교_TEXT, 학교_TOKENS, '문서1'),
      makeDoc('학교 바다 바다 바다 바다', tokens2, '문서2'),
    );
    const freq = termFrequencies(corpus, NO_FILTER);
    // 동률(4:4)이면 한국어 사전순 — '바다'(ㅂ)가 '학교'(ㅎ)보다 앞선다
    expect(freq).toEqual([
      { term: '바다', count: 4 },
      { term: '학교', count: 4 },
    ]);
  });
});

describe('corpusSummary', () => {
  it('문서 수·총 토큰·고유 단어·TTR을 계산한다', () => {
    const corpus = makeCorpus(makeDoc(학교_TEXT, 학교_TOKENS));
    const summary = corpusSummary(corpus, NO_FILTER);
    expect(summary.documentCount).toBe(1);
    expect(summary.totalTokens).toBe(3);
    expect(summary.uniqueTerms).toBe(1);
    expect(summary.ttr).toBeCloseTo(1 / 3);
    expect(summary.perDocument[0].ttr).toBeCloseTo(1 / 3);
  });

  it('빈 코퍼스에서 0으로 나누지 않는다', () => {
    const corpus = makeCorpus(makeDoc('', []));
    const summary = corpusSummary(corpus, NO_FILTER);
    expect(summary.ttr).toBe(0);
  });
});

describe('singleDocumentTrend (2.4 단일 문서 모드)', () => {
  it('문서를 10구간으로 나눠 구간별 출현을 센다', () => {
    const corpus = makeCorpus(makeDoc(학교_TEXT, 학교_TOKENS));
    const points = singleDocumentTrend(corpus.documents[0], '학교', NO_FILTER);
    expect(points).toHaveLength(10);
    const totalCount = points.reduce((s, p) => s + p.count, 0);
    expect(totalCount).toBe(3);
    // position 0(첫 구간)과 position 8·10(중후반 구간)에 분포
    expect(points[0].count).toBeGreaterThanOrEqual(1);
  });

  it('마지막 문자 위치 토큰도 마지막 구간에 안전하게 들어간다 (경계값)', () => {
    const tokens = [{ str: '끝', tag: 'NNG', position: 9, length: 1 }].map(toAnalyzedToken);
    const doc = makeDoc('아아아아아아아아아끝', tokens);
    const points = singleDocumentTrend(doc, '끝', NO_FILTER);
    expect(points[9].count).toBe(1);
  });
});

describe('multiDocumentTrend (2.4 다중 문서 모드)', () => {
  it('문서 1개 = 1포인트로 문서별 상대빈도 재료를 준다', () => {
    const doc2Tokens = [
      { str: '학교', tag: 'NNG', position: 0, length: 2 },
      { str: '바다', tag: 'NNG', position: 3, length: 2 },
    ].map(toAnalyzedToken);
    const corpus = makeCorpus(
      makeDoc(학교_TEXT, 학교_TOKENS, '갑'),
      makeDoc('학교 바다', doc2Tokens, '을'),
    );
    const points = multiDocumentTrend(corpus, '학교', NO_FILTER);
    expect(points).toEqual([
      { label: '갑', count: 3, total: 3 },
      { label: '을', count: 1, total: 2 },
    ]);
  });
});

describe('distinctiveTermsPerDocument (TF-IDF 특징 단어 — Voyant Summary 대응)', () => {
  it('다른 문서에 없는 단어를 특징 단어로 뽑는다', () => {
    const doc1Tokens = [
      { str: '학교', tag: 'NNG', position: 0, length: 2 },
      { str: '운동장', tag: 'NNG', position: 3, length: 3 },
      { str: '운동장', tag: 'NNG', position: 7, length: 3 },
    ].map(toAnalyzedToken);
    const doc2Tokens = [
      { str: '학교', tag: 'NNG', position: 0, length: 2 },
      { str: '바다', tag: 'NNG', position: 3, length: 2 },
    ].map(toAnalyzedToken);
    const corpus = makeCorpus(
      makeDoc('학교 운동장 운동장', doc1Tokens, '갑'),
      makeDoc('학교 바다', doc2Tokens, '을'),
    );
    const result = distinctiveTermsPerDocument(corpus, NO_FILTER, 3);
    expect(result).toHaveLength(2);
    // 두 문서 모두에 나오는 '학교'(idf=0)는 특징 단어가 아니다
    expect(result[0].terms.map((t) => t.term)).toEqual(['운동장']);
    expect(result[1].terms.map((t) => t.term)).toEqual(['바다']);
    expect(result[0].terms[0].score).toBeGreaterThan(result[1].terms[0].score); // tf 2 > 1
  });

  it('단일 문서 코퍼스에서는 빈 배열 (idf 무의미)', () => {
    const corpus = makeCorpus(makeDoc(학교_TEXT, 학교_TOKENS));
    expect(distinctiveTermsPerDocument(corpus, NO_FILTER)).toEqual([]);
  });
});

describe('trendForTerm (모드 자동 선택)', () => {
  it('단일 문서면 single, 다중 문서면 multi 모드를 쓴다', () => {
    const single = makeCorpus(makeDoc(학교_TEXT, 학교_TOKENS));
    expect(trendForTerm(single, '학교', NO_FILTER).mode).toBe('single');
    const multi = makeCorpus(
      makeDoc(학교_TEXT, 학교_TOKENS, 'a'),
      makeDoc(학교_TEXT, 학교_TOKENS, 'b'),
    );
    expect(trendForTerm(multi, '학교', NO_FILTER).mode).toBe('multi');
  });
});
