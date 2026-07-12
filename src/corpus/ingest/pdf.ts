// .pdf 파서 (3-2) — pdfjs-dist는 dynamic import로 업로드 시에만 로드 (~500KB)
import type { DocumentInput } from '../corpusSchema';

function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `doc-${Math.random().toString(36).slice(2)}`;
}

export async function ingestPdfFile(file: File): Promise<DocumentInput> {
  const pdfjs = await import('pdfjs-dist');
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

  try {
    const loadingTask = pdfjs.getDocument({ data: await file.arrayBuffer() });
    const doc = await loadingTask.promise;
    const pages: string[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const line = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (line) pages.push(line);
    }
    await loadingTask.destroy();
    const text = pages.join('\n\n').trim();
    if (!text) {
      throw new Error('빈 문서');
    }
    const title = file.name.replace(/\.[^.]+$/, '') || file.name;
    return { id: newId(), title, text };
  } catch (error) {
    console.error('pdf 파싱 실패:', error);
    throw new Error(
      '.pdf에서 텍스트를 추출하지 못했습니다. 스캔 이미지 PDF(글자가 그림인 문서)는 지원하지 않습니다.',
    );
  }
}
