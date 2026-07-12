// 리더 하이라이트 세그먼트 계산 (순수 함수) — 2-6
// Kiwi position/length 범위 기반. form 문자열 매칭 금지 (융합 음절·자모 분해형 대응).
import type { AnalyzedDocument } from '../../analysis/types';

export interface Segment {
  text: string;
  highlighted: boolean;
  position: number;
}

/** 선택 단어의 토큰 범위로 원문을 분할한다. 겹치는 범위는 병합. */
export function buildSegments(doc: AnalyzedDocument, term: string | null): Segment[] {
  if (!term) {
    return [{ text: doc.text, highlighted: false, position: 0 }];
  }
  const ranges: { start: number; end: number }[] = [];
  for (const token of doc.tokens) {
    if (token.form !== term) continue;
    const start = token.position;
    const end = token.position + token.length;
    const last = ranges[ranges.length - 1];
    if (last && start <= last.end) {
      last.end = Math.max(last.end, end);
    } else {
      ranges.push({ start, end });
    }
  }
  const segments: Segment[] = [];
  let cursor = 0;
  for (const r of ranges) {
    if (r.start > cursor) {
      segments.push({
        text: doc.text.slice(cursor, r.start),
        highlighted: false,
        position: cursor,
      });
    }
    segments.push({ text: doc.text.slice(r.start, r.end), highlighted: true, position: r.start });
    cursor = r.end;
  }
  if (cursor < doc.text.length) {
    segments.push({ text: doc.text.slice(cursor), highlighted: false, position: cursor });
  }
  return segments;
}
