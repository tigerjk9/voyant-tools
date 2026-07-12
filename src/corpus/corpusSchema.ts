import { z } from 'zod';

// 경계 검증: 사용자 입력(붙여넣기·파일)이 시스템에 들어오는 유일한 관문 (AC-5)
export const CORPUS_LIMITS = {
  /** 코퍼스 총 텍스트 크기 상한 (UTF-8 바이트) */
  maxTotalBytes: 10 * 1024 * 1024,
  /** 문서 수 상한 */
  maxDocuments: 50,
} as const;

const encoder = new TextEncoder();

export const documentInputSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1, '문서 제목이 비어 있습니다.'),
  text: z
    .string()
    .refine((t) => t.trim().length > 0, '텍스트가 비어 있습니다. 분석할 내용을 입력해 주세요.'),
});

export type DocumentInput = z.infer<typeof documentInputSchema>;

export const corpusInputSchema = z
  .object({
    documents: z
      .array(documentInputSchema)
      .min(1, '분석할 문서가 없습니다.')
      .max(
        CORPUS_LIMITS.maxDocuments,
        `문서는 최대 ${CORPUS_LIMITS.maxDocuments}개까지 분석할 수 있습니다.`,
      ),
  })
  .refine(
    (c) =>
      c.documents.reduce((sum, d) => sum + encoder.encode(d.text).length, 0) <=
      CORPUS_LIMITS.maxTotalBytes,
    {
      message: `텍스트 총량이 ${CORPUS_LIMITS.maxTotalBytes / 1024 / 1024}MB를 초과했습니다. 문서를 나누거나 줄여 주세요.`,
      path: ['documents'],
    },
  );

export type CorpusInput = z.infer<typeof corpusInputSchema>;

/** 검증 결과를 사용자 안내 메시지와 함께 돌려준다. */
export function validateCorpusInput(
  input: unknown,
): { ok: true; corpus: CorpusInput } | { ok: false; message: string } {
  const parsed = corpusInputSchema.safeParse(input);
  if (parsed.success) {
    return { ok: true, corpus: parsed.data };
  }
  const first = parsed.error.issues[0];
  return { ok: false, message: first?.message ?? '입력을 확인해 주세요.' };
}
