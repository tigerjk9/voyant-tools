import {
  baseTag,
  buildCodePointToUtf16Map,
  displayForm,
  filterTokens,
  matchesPosFilter,
  toAnalyzedToken,
} from './tokenize';
import type { AnalyzedToken } from './types';

// 스파이크(docs/spike-kiwi.md §3)에서 기록한 실제 Kiwi 출력 픽스처
const RAW_먹었다 = [
  { str: '나', tag: 'NP', position: 0, length: 1 },
  { str: '는', tag: 'JX', position: 1, length: 1 },
  { str: '밥', tag: 'NNG', position: 3, length: 1 },
  { str: '을', tag: 'JKO', position: 4, length: 1 },
  { str: '먹', tag: 'VV', position: 6, length: 1 },
  { str: '었', tag: 'EP', position: 7, length: 1 },
  { str: '다', tag: 'EF', position: 8, length: 1 },
];

describe('baseTag', () => {
  it('불규칙 접미 태그를 기본 태그로 정규화한다 (VA-I → VA)', () => {
    expect(baseTag('VA-I')).toBe('VA');
    expect(baseTag('NNG')).toBe('NNG');
  });
});

describe('displayForm', () => {
  it('용언 어간에 "다"를 붙여 표시형을 만든다', () => {
    expect(displayForm('먹', 'VV')).toBe('먹다');
    expect(displayForm('반갑', 'VA')).toBe('반갑다');
  });

  it('명사는 그대로 둔다', () => {
    expect(displayForm('학교', 'NNG')).toBe('학교');
  });
});

describe('matchesPosFilter', () => {
  it('nouns 모드는 명사만 통과시킨다', () => {
    expect(matchesPosFilter('NNG', 'nouns')).toBe(true);
    expect(matchesPosFilter('VV', 'nouns')).toBe(false);
  });

  it('content 모드는 명사+동사+형용사를 통과시키고 조사·어미를 제외한다', () => {
    expect(matchesPosFilter('NNG', 'content')).toBe(true);
    expect(matchesPosFilter('VV', 'content')).toBe(true);
    expect(matchesPosFilter('VA', 'content')).toBe(true);
    expect(matchesPosFilter('JKS', 'content')).toBe(false);
    expect(matchesPosFilter('EF', 'content')).toBe(false);
  });

  it('all 모드도 조사·어미·기호는 제외한다', () => {
    expect(matchesPosFilter('MAG', 'all')).toBe(true);
    expect(matchesPosFilter('JKS', 'all')).toBe(false);
    expect(matchesPosFilter('SF', 'all')).toBe(false);
  });
});

describe('filterTokens (1-4)', () => {
  const tokens: AnalyzedToken[] = RAW_먹었다.map(toAnalyzedToken);

  it('content 모드: 조사·어미 제거 후 명사·용언만 남는다', () => {
    const result = filterTokens(tokens, { mode: 'content', stopwords: new Set() });
    expect(result.map((t) => t.form)).toEqual(['밥', '먹다']);
  });

  it('불용어 온/오프에 따라 결과가 달라진다', () => {
    const withoutStop = filterTokens(tokens, { mode: 'content', stopwords: new Set() });
    const withStop = filterTokens(tokens, { mode: 'content', stopwords: new Set(['먹다']) });
    expect(withoutStop).toHaveLength(2);
    expect(withStop.map((t) => t.form)).toEqual(['밥']);
  });
});

describe('buildCodePointToUtf16Map (비BMP 가드)', () => {
  it('BMP 전용 텍스트에는 null을 반환한다 (변환 생략)', () => {
    expect(buildCodePointToUtf16Map('학교가 학교를')).toBeNull();
  });

  it('이모지 포함 시 코드포인트 → UTF-16 인덱스를 매핑한다', () => {
    const text = '😀학교';
    const map = buildCodePointToUtf16Map(text);
    expect(map).not.toBeNull();
    // 코드포인트 1('학')은 UTF-16 인덱스 2 (이모지가 서러게이트 쌍)
    expect(map![1]).toBe(2);
    expect(text.slice(map![1], map![1] + 1)).toBe('학');
  });
});
