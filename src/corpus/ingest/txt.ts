// 텍스트 입력 인제스트: 붙여넣기 + .txt 파일 (Phase 3에서 docx/hwpx/pdf 추가)
import type { DocumentInput } from '../corpusSchema';

function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `doc-${Math.random().toString(36).slice(2)}`;
}

/** 붙여넣은 텍스트를 문서 입력으로 변환 */
export function ingestPastedText(text: string, title = '붙여넣은 텍스트'): DocumentInput {
  return { id: newId(), title, text: stripBom(text) };
}

/** .txt 파일을 문서 입력으로 변환 (UTF-8 가정 — File.text() 표준 동작) */
export async function ingestTxtFile(file: File): Promise<DocumentInput> {
  const text = stripBom(await file.text());
  const title = file.name.replace(/\.[^.]+$/, '') || file.name;
  return { id: newId(), title, text };
}
