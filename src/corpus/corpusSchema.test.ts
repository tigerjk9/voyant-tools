import { CORPUS_LIMITS, validateCorpusInput } from './corpusSchema';

function doc(text: string, id = 'd1') {
  return { id, title: '테스트 문서', text };
}

describe('corpusSchema (AC-5)', () => {
  it('정상 입력을 통과시킨다', () => {
    const result = validateCorpusInput({ documents: [doc('학교가 학교를 학교에서')] });
    expect(result.ok).toBe(true);
  });

  it('빈 텍스트를 거부하고 안내 메시지를 준다', () => {
    const result = validateCorpusInput({ documents: [doc('   ')] });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toContain('비어');
  });

  it('문서 0개를 거부한다', () => {
    const result = validateCorpusInput({ documents: [] });
    expect(result.ok).toBe(false);
  });

  it('50문서 초과를 거부한다', () => {
    const documents = Array.from({ length: CORPUS_LIMITS.maxDocuments + 1 }, (_, i) =>
      doc('내용', `d${i}`),
    );
    const result = validateCorpusInput({ documents });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toContain('50');
  });

  it('총 10MB 초과를 거부한다 (한글 UTF-8 3바이트 기준)', () => {
    // 한글 1자 = UTF-8 3바이트 → 350만 자 ≈ 10.5MB
    const big = '가'.repeat(3_500_000);
    const result = validateCorpusInput({ documents: [doc(big)] });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toContain('10MB');
  });

  it('10MB 이내 대용량은 통과한다', () => {
    const big = '가'.repeat(3_000_000); // 9MB
    const result = validateCorpusInput({ documents: [doc(big)] });
    expect(result.ok).toBe(true);
  });
});
