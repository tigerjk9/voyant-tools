// 파일 인제스트 디스패처 — 확장자별 파서 선택, 파서는 전부 dynamic import (2.3)
import type { DocumentInput } from '../corpusSchema';
import { ingestTxtFile } from './txt';

export const ACCEPTED_EXTENSIONS = ['.txt', '.docx', '.hwpx', '.pdf'] as const;
export const FILE_ACCEPT = ACCEPTED_EXTENSIONS.join(',');

export async function ingestFile(file: File): Promise<DocumentInput> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.txt')) {
    return ingestTxtFile(file);
  }
  if (name.endsWith('.docx')) {
    const { ingestDocxFile } = await import('./docx');
    return ingestDocxFile(file);
  }
  if (name.endsWith('.hwpx')) {
    const { ingestHwpxFile } = await import('./hwpx');
    return ingestHwpxFile(file);
  }
  if (name.endsWith('.pdf')) {
    const { ingestPdfFile } = await import('./pdf');
    return ingestPdfFile(file);
  }
  if (name.endsWith('.hwp')) {
    throw new Error(
      '구버전 .hwp(바이너리)는 지원하지 않습니다. 한글에서 "다른 이름으로 저장 → HWPX 문서(*.hwpx)"로 변환해 주세요.',
    );
  }
  throw new Error(`지원하지 않는 파일 형식입니다. (지원: ${ACCEPTED_EXTENSIONS.join(', ')})`);
}
