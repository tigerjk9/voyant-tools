// KWIC(Keyword-in-Context) 용례 색인 (순수 함수) — 문맥 패널
import type { AnalyzedCorpus, KwicEntry } from './types';

/** position에서 왼쪽으로 어절 N개를 원문에서 수집 */
function leftContext(text: string, from: number, words: number): string {
  let i = from;
  let seen = 0;
  let inWord = false;
  while (i > 0) {
    const ch = text[i - 1];
    const isSpace = /\s/.test(ch);
    if (isSpace && inWord) {
      seen += 1;
      if (seen >= words) break;
      inWord = false;
    } else if (!isSpace) {
      inWord = true;
    }
    i -= 1;
  }
  return text.slice(i, from).replace(/\s+/g, ' ').trim();
}

/** position에서 오른쪽으로 어절 N개를 원문에서 수집 */
function rightContext(text: string, from: number, words: number): string {
  let i = from;
  let seen = 0;
  let inWord = false;
  while (i < text.length) {
    const ch = text[i];
    const isSpace = /\s/.test(ch);
    if (isSpace && inWord) {
      seen += 1;
      if (seen >= words) break;
      inWord = false;
    } else if (!isSpace) {
      inWord = true;
    }
    i += 1;
  }
  return text.slice(from, i).replace(/\s+/g, ' ').trim();
}

/**
 * 선택 단어(표시형)의 전체 용례를 수집한다.
 * 컨텍스트는 형태소가 아닌 원문 어절 단위로 잘라 읽기 자연스럽게 유지한다.
 */
export function kwicForTerm(
  corpus: AnalyzedCorpus,
  term: string,
  contextWords = 5,
): KwicEntry[] {
  const entries: KwicEntry[] = [];
  corpus.documents.forEach((doc, docIndex) => {
    for (const token of doc.tokens) {
      if (token.form !== term) continue;
      const end = token.position + token.length;
      entries.push({
        docIndex,
        docTitle: doc.title,
        position: token.position,
        length: token.length,
        left: leftContext(doc.text, token.position, contextWords),
        match: doc.text.slice(token.position, end),
        right: rightContext(doc.text, end, contextWords),
      });
    }
  });
  return entries;
}
