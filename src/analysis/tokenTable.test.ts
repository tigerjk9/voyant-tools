import { TokenTable } from './tokenTable';
import type { AnalyzedToken } from './types';

const TOKENS: AnalyzedToken[] = [
  { form: '학교', tag: 'NNG', position: 0, length: 2 },
  { form: '가다', tag: 'VV', position: 3, length: 1 },
  { form: '학교', tag: 'NNG', position: 5, length: 2 },
];

describe('TokenTable (컬럼나 토큰 저장소)', () => {
  it('fromTokens → 반복(iterate) 라운드트립이 동일하다', () => {
    const table = TokenTable.fromTokens(TOKENS);
    expect(table.length).toBe(3);
    expect([...table]).toEqual(TOKENS);
  });

  it('인덱스 접근자가 컬럼 값을 복원한다 (어휘 사전 공유)', () => {
    const table = TokenTable.fromTokens(TOKENS);
    expect(table.form(0)).toBe('학교');
    expect(table.form(2)).toBe('학교');
    expect(table.form(0)).toBe(table.form(2)); // 동일 어휘는 같은 문자열 참조
    expect(table.tag(1)).toBe('VV');
    expect(table.position(2)).toBe(5);
    expect(table.tokenLength(2)).toBe(2);
    expect(table.at(1)).toEqual(TOKENS[1]);
  });

  it('concatColumns가 배치들을 단일 테이블로 병합한다', () => {
    // 워커 프로토콜과 동일하게 공유 어휘 사전 + 배치 컬럼으로 구성
    const vocab = ['학교', '가다'];
    const tags = ['NNG', 'VV'];
    const merged = TokenTable.concatColumns(
      [
        {
          formIds: new Uint32Array([0, 1]),
          tagIds: new Uint16Array([0, 1]),
          positions: new Uint32Array([0, 3]),
          lengths: new Uint16Array([2, 1]),
        },
        {
          formIds: new Uint32Array([0]),
          tagIds: new Uint16Array([0]),
          positions: new Uint32Array([5]),
          lengths: new Uint16Array([2]),
        },
      ],
      vocab,
      tags,
    );
    expect(merged.length).toBe(3);
    expect([...merged]).toEqual(TOKENS);
  });

  it('빈 테이블도 안전하다', () => {
    const empty = TokenTable.fromTokens([]);
    expect(empty.length).toBe(0);
    expect([...empty]).toEqual([]);
  });
});
