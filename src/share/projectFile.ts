// 프로젝트 파일 (.json) 내보내기/가져오기 (4-1 기본 경로, AC-8)
// 분석 결과가 아닌 "원문 + 설정"을 저장한다 — 가져올 때 재분석 (파일 크기 최소화, 모델 버전 독립)
import { z } from 'zod';
import type { PosFilterMode } from '../analysis/types';

export const PROJECT_VERSION = 1;

const projectSchema = z.object({
  app: z.literal('geulnun'),
  version: z.number().int().min(1),
  documents: z
    .array(z.object({ id: z.string(), title: z.string(), text: z.string() }))
    .min(1),
  settings: z.object({
    filterMode: z.enum(['nouns', 'content', 'all']),
    stopwords: z.array(z.string()),
    topN: z.number().int().min(1).max(500),
    selectedTerm: z.string().nullable(),
  }),
});

export type GeulnunProject = z.infer<typeof projectSchema>;

export interface ProjectInput {
  documents: { id: string; title: string; text: string }[];
  filterMode: PosFilterMode;
  stopwords: ReadonlySet<string>;
  topN: number;
  selectedTerm: string | null;
}

export function buildProject(input: ProjectInput): GeulnunProject {
  return {
    app: 'geulnun',
    version: PROJECT_VERSION,
    documents: input.documents.map((d) => ({ id: d.id, title: d.title, text: d.text })),
    settings: {
      filterMode: input.filterMode,
      stopwords: [...input.stopwords],
      topN: input.topN,
      selectedTerm: input.selectedTerm,
    },
  };
}

export function projectToBlob(project: GeulnunProject): Blob {
  return new Blob([JSON.stringify(project)], { type: 'application/json' });
}

/** 가져오기 — 경계 검증 (zod). 실패 시 사용자 안내 메시지 반환 */
export function parseProject(
  raw: unknown,
): { ok: true; project: GeulnunProject } | { ok: false; message: string } {
  let value = raw;
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw);
    } catch {
      return { ok: false, message: '프로젝트 파일이 올바른 JSON이 아닙니다.' };
    }
  }
  const parsed = projectSchema.safeParse(value);
  if (!parsed.success) {
    return { ok: false, message: '글눈 프로젝트 파일이 아니거나 형식이 손상되었습니다.' };
  }
  return { ok: true, project: parsed.data };
}
