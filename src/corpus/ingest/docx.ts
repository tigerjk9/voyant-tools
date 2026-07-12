// .docx 파서 (3-2) — mammoth는 dynamic import로 업로드 시에만 로드 (메인 번들 크기 0 증가)
import type { DocumentInput } from '../corpusSchema';

function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `doc-${Math.random().toString(36).slice(2)}`;
}

export async function ingestDocxFile(file: File): Promise<DocumentInput> {
  const mammoth = await import('mammoth');
  try {
    const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    const text = result.value.trim();
    if (!text) {
      throw new Error('빈 문서');
    }
    const title = file.name.replace(/\.[^.]+$/, '') || file.name;
    return { id: newId(), title, text };
  } catch (error) {
    console.error('docx 파싱 실패:', error);
    throw new Error('.docx 파일에서 텍스트를 추출하지 못했습니다. 파일이 손상되었거나 빈 문서일 수 있습니다.');
  }
}
