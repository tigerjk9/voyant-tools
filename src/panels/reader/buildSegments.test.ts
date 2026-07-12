import { buildSegments } from './readerSegments';
import { toAnalyzedToken } from '../../analysis/tokenize';
import { TokenTable } from '../../analysis/tokenTable';
import type { AnalyzedDocument } from '../../analysis/types';

// 스파이크 §3 실측: "그는 학교에 갔다" — 갔=가(VV)+었(EP) 겹침 케이스
const TEXT = '그는 학교에 갔다';
const TOKENS = [
  { str: '그', tag: 'NP', position: 0, length: 1 },
  { str: '는', tag: 'JX', position: 1, length: 1 },
  { str: '학교', tag: 'NNG', position: 3, length: 2 },
  { str: '에', tag: 'JKB', position: 5, length: 1 },
  { str: '가', tag: 'VV', position: 7, length: 1 },
  { str: '었', tag: 'EP', position: 7, length: 1 },
  { str: '다', tag: 'EF', position: 8, length: 1 },
].map(toAnalyzedToken);

const doc: AnalyzedDocument = {
  id: 'd',
  title: 't',
  text: TEXT,
  tokens: TokenTable.fromTokens(TOKENS),
};

describe('buildSegments (2-6 하이라이트)', () => {
  it('비융합 품사(명사)는 원문[start:start+len]과 형태가 일치한다', () => {
    const segments = buildSegments(doc, '학교');
    const highlighted = segments.filter((s) => s.highlighted);
    expect(highlighted).toHaveLength(1);
    expect(highlighted[0].text).toBe('학교');
    expect(highlighted[0].position).toBe(3);
  });

  it('활용형 "갔다" → "가다"(어간) 선택 시 겹침 범위를 병합해 하이라이트한다', () => {
    // 표시형 '가다'(VV 가) 선택 — 원문에서는 '갔'(융합 음절) 위치
    const segments = buildSegments(doc, '가다');
    const highlighted = segments.filter((s) => s.highlighted);
    expect(highlighted).toHaveLength(1);
    // form 문자열 매칭이 아닌 position/length 범위 기반 — 원문 조각은 '갔'
    expect(highlighted[0].text).toBe('갔');
    expect(highlighted[0].position).toBe(7);
  });

  it('전체 텍스트를 빠짐없이 복원한다 (세그먼트 연결 = 원문)', () => {
    for (const term of ['학교', '가다', null]) {
      const joined = buildSegments(doc, term)
        .map((s) => s.text)
        .join('');
      expect(joined).toBe(TEXT);
    }
  });

  it('선택이 없으면 하이라이트 없는 단일 세그먼트를 준다', () => {
    const segments = buildSegments(doc, null);
    expect(segments).toEqual([{ text: TEXT, highlighted: false, position: 0 }]);
  });
});
