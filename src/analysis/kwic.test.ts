import { kwicForTerm } from './kwic';
import { toAnalyzedToken } from './tokenize';
import { TokenTable } from './tokenTable';
import type { AnalyzedCorpus } from './types';

const TEXT = '봄이 오면 산에 학교 아이들이 학교 운동장에서 뛰논다';
// 필요한 토큰만 픽스처로 구성 (학교 2회)
const TOKENS = [
  { str: '학교', tag: 'NNG', position: 9, length: 2 },
  { str: '학교', tag: 'NNG', position: 17, length: 2 },
].map(toAnalyzedToken);

const corpus: AnalyzedCorpus = {
  documents: [{ id: 'd1', title: '테스트', text: TEXT, tokens: TokenTable.fromTokens(TOKENS) }],
  modelVersion: 'test',
};

describe('kwicForTerm (2-5)', () => {
  it('선택 단어의 전체 용례를 수집한다', () => {
    const entries = kwicForTerm(corpus, '학교', 2);
    expect(entries).toHaveLength(2);
    expect(entries[0].match).toBe('학교');
    expect(entries[0].position).toBe(9);
    expect(entries[1].position).toBe(17);
  });

  it('전후 N어절 컨텍스트를 원문에서 자른다', () => {
    const entries = kwicForTerm(corpus, '학교', 2);
    expect(entries[0].left).toBe('오면 산에');
    expect(entries[0].right).toBe('아이들이 학교');
    expect(entries[1].left).toBe('학교 아이들이');
    expect(entries[1].right).toBe('운동장에서 뛰논다');
  });

  it('문서 처음/끝 경계에서 안전하다', () => {
    const edgeTokens = [{ str: '봄', tag: 'NNG', position: 0, length: 1 }].map(toAnalyzedToken);
    const edgeCorpus: AnalyzedCorpus = {
      documents: [
        { id: 'd', title: 't', text: TEXT, tokens: TokenTable.fromTokens(edgeTokens) },
      ],
      modelVersion: 'test',
    };
    const entries = kwicForTerm(edgeCorpus, '봄', 3);
    expect(entries[0].left).toBe('');
    expect(entries[0].match).toBe('봄');
  });

  it('일치하는 용례가 없으면 빈 배열을 반환한다', () => {
    expect(kwicForTerm(corpus, '없는단어')).toEqual([]);
  });
});
