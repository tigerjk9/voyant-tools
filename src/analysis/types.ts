// 분석 도메인 공용 타입 — UI 무관, 불변 객체 전제
import type { TokenTable } from './tokenTable';

/** 형태소 분석을 거친 개별 토큰. position/length는 원문 UTF-16 인덱스 기준. */
export interface AnalyzedToken {
  /** 표시용 형태 (용언은 어간+"다" 복원: 먹 → 먹다) */
  readonly form: string;
  /** Kiwi 품사 태그 (기본형으로 정규화: VA-I → VA) */
  readonly tag: string;
  /** 원문에서의 시작 위치 (UTF-16 인덱스, 하이라이트용) */
  readonly position: number;
  /** 원문에서의 길이 (UTF-16 단위) */
  readonly length: number;
}

/** 문서 1건의 분석 결과 — 토큰은 컬럼나 테이블로 보관 (GC 스파이크 방지, tokenTable.ts) */
export interface AnalyzedDocument {
  readonly id: string;
  readonly title: string;
  readonly text: string;
  readonly tokens: TokenTable;
}

/** 코퍼스 전체 분석 결과 */
export interface AnalyzedCorpus {
  readonly documents: readonly AnalyzedDocument[];
  readonly modelVersion: string;
}

/** 품사 필터 모드: 명사만 / 명사+용언(기본) / 전체 형태소 */
export type PosFilterMode = 'nouns' | 'content' | 'all';

export interface TokenFilterOptions {
  readonly mode: PosFilterMode;
  /** 표시형(form) 기준 불용어 집합 */
  readonly stopwords: ReadonlySet<string>;
}

export interface TermCount {
  readonly term: string;
  readonly count: number;
}

/** 추이 그래프의 한 점 */
export interface TrendPoint {
  /** 구간 라벨 (단일 문서: "1"~"10" 구간, 다중 문서: 문서 제목) */
  readonly label: string;
  /** 선택 단어 출현 횟수 */
  readonly count: number;
  /** 구간 내 전체(필터 통과) 토큰 수 — 상대빈도 분모 */
  readonly total: number;
}

export interface KwicEntry {
  readonly docIndex: number;
  readonly docTitle: string;
  /** 원문 내 시작 위치 (리더 스크롤 연동용) */
  readonly position: number;
  readonly length: number;
  readonly left: string;
  readonly match: string;
  readonly right: string;
}

/** 요약 패널 통계 */
export interface CorpusSummary {
  readonly documentCount: number;
  /** 필터 통과 토큰 총수 */
  readonly totalTokens: number;
  /** 고유 단어(표시형) 수 */
  readonly uniqueTerms: number;
  /** 어휘 다양성 (uniqueTerms / totalTokens) */
  readonly ttr: number;
  readonly topTerms: readonly TermCount[];
  readonly perDocument: readonly {
    readonly id: string;
    readonly title: string;
    readonly totalTokens: number;
    readonly uniqueTerms: number;
    readonly ttr: number;
  }[];
}
