import { collocatesForTerm } from './collocates';
import { compareDocuments } from './compare';
import { toAnalyzedToken } from './tokenize';
import { TokenTable } from './tokenTable';
import type { AnalyzedCorpus, TokenFilterOptions } from './types';

const NO_FILTER: TokenFilterOptions = { mode: 'content', stopwords: new Set() };

function doc(id: string, words: string[]): AnalyzedCorpus['documents'][number] {
  let pos = 0;
  const tokens = words.map((w) => {
    const t = { str: w, tag: 'NNG', position: pos, length: w.length };
    pos += w.length + 1;
    return toAnalyzedToken(t);
  });
  return { id, title: id, text: words.join(' '), tokens: TokenTable.fromTokens(tokens) };
}

describe('collocatesForTerm (4-3)', () => {
  it('창 안의 공기어를 세고 내림차순 정렬한다', () => {
    const corpus: AnalyzedCorpus = {
      documents: [doc('a', ['닭', '점순', '닭', '고추장', '점순'])],
      modelVersion: 't',
    };
    const result = collocatesForTerm(corpus, '닭', NO_FILTER, 2);
    // 닭(0): 점순(1),닭(2 제외) / 닭(2): 점순(1),고추장(3),점순(4)... 창=±2 필터 토큰 기준
    const asMap = Object.fromEntries(result.map((r) => [r.term, r.count]));
    expect(asMap['점순']).toBeGreaterThanOrEqual(2);
    expect(asMap['닭']).toBeUndefined(); // 자기 자신 제외
  });

  it('창 밖 단어는 세지 않는다', () => {
    const corpus: AnalyzedCorpus = {
      documents: [doc('a', ['멀리', '하나', '둘', '셋', '넷', '중심', '가까이'])],
      modelVersion: 't',
    };
    const result = collocatesForTerm(corpus, '중심', NO_FILTER, 1);
    const terms = result.map((r) => r.term);
    expect(terms).toContain('넷');
    expect(terms).toContain('가까이');
    expect(terms).not.toContain('멀리');
  });

  it('일치가 없으면 빈 배열', () => {
    const corpus: AnalyzedCorpus = { documents: [doc('a', ['닭'])], modelVersion: 't' };
    expect(collocatesForTerm(corpus, '없음', NO_FILTER)).toEqual([]);
  });
});

describe('compareDocuments (4-4)', () => {
  it('두 문서의 상대빈도(1000토큰당)를 비교한다', () => {
    const corpus: AnalyzedCorpus = {
      documents: [
        doc('갑', ['학교', '학교', '바다', '하늘']),
        doc('을', ['학교', '바다', '바다', '바다']),
      ],
      modelVersion: 't',
    };
    const rows = compareDocuments(corpus, 0, 1, NO_FILTER);
    const 학교 = rows.find((r) => r.term === '학교');
    const 바다 = rows.find((r) => r.term === '바다');
    expect(학교).toEqual({ term: '학교', aCount: 2, bCount: 1, aRel: 500, bRel: 250 });
    expect(바다?.aRel).toBe(250);
    expect(바다?.bRel).toBe(750);
    // 합산 빈도 내림차순
    expect(rows[0].term).toBe('바다');
  });

  it('한쪽에만 있는 단어도 포함한다', () => {
    const corpus: AnalyzedCorpus = {
      documents: [doc('갑', ['하늘']), doc('을', ['바다'])],
      modelVersion: 't',
    };
    const rows = compareDocuments(corpus, 0, 1, NO_FILTER);
    expect(rows.find((r) => r.term === '하늘')?.bCount).toBe(0);
    expect(rows.find((r) => r.term === '바다')?.aCount).toBe(0);
  });
});
