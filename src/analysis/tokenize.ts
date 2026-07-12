// Kiwi 원시 토큰 → 분석 토큰 변환 + 품사 필터 (순수 함수)
import type { AnalyzedToken, TokenFilterOptions } from './types';

/** Kiwi가 반환하는 원시 토큰의 최소 형태 (kiwi-nlp TokenInfo 부분집합) */
export interface RawKiwiToken {
  readonly str: string;
  readonly tag: string;
  /** 코드포인트 단위 시작 위치 */
  readonly position: number;
  /** 코드포인트 단위 길이 */
  readonly length: number;
}

/** 불규칙 변형 접미 태그(VA-I 등)를 기본 태그로 정규화 */
export function baseTag(tag: string): string {
  const dash = tag.indexOf('-');
  return dash === -1 ? tag : tag.slice(0, dash);
}

/** 일반명사·고유명사 */
const NOUN_TAGS: ReadonlySet<string> = new Set(['NNG', 'NNP']);
/** 동사·형용사 (계사 VCP/VCN, 보조용언 VX 제외) */
const PREDICATE_TAGS: ReadonlySet<string> = new Set(['VV', 'VA']);
/** 'all' 모드에서도 제외하는 태그: 조사(J*), 어미(E*), 접사(XP/XS), 기호(S*), 웹(W_) */
const NEVER_CONTENT_PREFIX = ['J', 'E', 'XP', 'XS', 'S', 'W'] as const;

function isNeverContent(tag: string): boolean {
  return NEVER_CONTENT_PREFIX.some((p) => tag.startsWith(p));
}

/** 용언이면 어간+"다"로 표시형 복원, 그 외는 형태 그대로 */
export function displayForm(str: string, tag: string): string {
  return PREDICATE_TAGS.has(tag) || tag === 'VX' || tag === 'VCN' ? `${str}다` : str;
}

/**
 * 원시 Kiwi 토큰을 분석 토큰으로 변환한다.
 * 코드포인트 → UTF-16 오프셋 변환은 워커에서 chunk 단위로 처리한 뒤 넘어온다고 가정한다.
 */
export function toAnalyzedToken(raw: RawKiwiToken): AnalyzedToken {
  const tag = baseTag(raw.tag);
  return {
    form: displayForm(raw.str, tag),
    tag,
    position: raw.position,
    length: raw.length,
  };
}

/** 품사 필터: 모드별 내용어 판별 (불용어 제외 전 단계) */
export function matchesPosFilter(tag: string, mode: TokenFilterOptions['mode']): boolean {
  switch (mode) {
    case 'nouns':
      return NOUN_TAGS.has(tag);
    case 'content':
      return NOUN_TAGS.has(tag) || PREDICATE_TAGS.has(tag);
    case 'all':
      return !isNeverContent(tag);
  }
}

/** 품사 필터 + 불용어를 적용해 집계 대상 토큰만 남긴다. (TokenTable·배열 모두 수용) */
export function filterTokens(
  tokens: Iterable<AnalyzedToken>,
  options: TokenFilterOptions,
): AnalyzedToken[] {
  const out: AnalyzedToken[] = [];
  for (const t of tokens) {
    if (matchesPosFilter(t.tag, options.mode) && !options.stopwords.has(t.form)) {
      out.push(t);
    }
  }
  return out;
}

/**
 * 코드포인트 인덱스 → UTF-16 인덱스 변환 테이블을 만든다.
 * 비BMP 문자(이모지 등)가 없으면 null을 반환해 변환을 생략한다 (스파이크 §3 가드).
 */
export function buildCodePointToUtf16Map(text: string): Uint32Array | null {
  if (!/[\uD800-\uDBFF]/.test(text)) {
    return null;
  }
  const map = new Uint32Array([...text].length + 1);
  let cp = 0;
  let utf16 = 0;
  for (const ch of text) {
    map[cp] = utf16;
    cp += 1;
    utf16 += ch.length;
  }
  map[cp] = utf16;
  return map;
}
