import { termFrequenciesToCsv } from './csv';

describe('termFrequenciesToCsv (3-6)', () => {
  it('BOM + 헤더 + 행을 만든다', () => {
    const csv = termFrequenciesToCsv([
      { term: '학교', count: 3 },
      { term: '바다', count: 1 },
    ]);
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv).toContain('단어,빈도');
    expect(csv).toContain('학교,3');
    expect(csv).toContain('바다,1');
  });

  it('쉼표·따옴표가 든 값을 이스케이프한다', () => {
    const csv = termFrequenciesToCsv([{ term: 'a,"b"', count: 1 }]);
    expect(csv).toContain('"a,""b""",1');
  });
});
