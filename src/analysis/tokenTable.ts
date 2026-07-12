// 컬럼나 토큰 저장소 — 토큰당 JS 객체 대신 typed array 4개 + 어휘 사전으로 유지한다.
// 30만 어절(67만 토큰)에서 객체 배열이 유발하던 V8 major GC 스파이크(AC-3)를 제거하는 구조.
// 소비층 호환을 위해 Iterable<AnalyzedToken>을 구현한다 (yield되는 객체는 young-gen에서 즉사).
import type { AnalyzedToken } from './types';

/** 배치 전송·병합에 쓰는 원시 컬럼 묶음 */
export interface TokenColumns {
  formIds: Uint32Array;
  tagIds: Uint16Array;
  positions: Uint32Array;
  lengths: Uint16Array;
}

export class TokenTable implements Iterable<AnalyzedToken> {
  readonly length: number;

  private constructor(
    private readonly cols: TokenColumns,
    private readonly vocab: readonly string[],
    private readonly tagList: readonly string[],
  ) {
    this.length = cols.formIds.length;
  }

  static fromColumns(
    cols: TokenColumns,
    vocab: readonly string[],
    tagList: readonly string[],
  ): TokenTable {
    return new TokenTable(cols, vocab, tagList);
  }

  /** 여러 배치 컬럼을 단일 테이블로 병합 (완료 시 1회 할당) */
  static concatColumns(
    parts: readonly TokenColumns[],
    vocab: readonly string[],
    tagList: readonly string[],
  ): TokenTable {
    const total = parts.reduce((s, p) => s + p.formIds.length, 0);
    const cols: TokenColumns = {
      formIds: new Uint32Array(total),
      tagIds: new Uint16Array(total),
      positions: new Uint32Array(total),
      lengths: new Uint16Array(total),
    };
    let offset = 0;
    for (const p of parts) {
      cols.formIds.set(p.formIds, offset);
      cols.tagIds.set(p.tagIds, offset);
      cols.positions.set(p.positions, offset);
      cols.lengths.set(p.lengths, offset);
      offset += p.formIds.length;
    }
    return new TokenTable(cols, vocab, tagList);
  }

  /** 객체 배열에서 변환 — 테스트 픽스처·사전 계산 데모 JSON 로딩용 */
  static fromTokens(tokens: readonly AnalyzedToken[]): TokenTable {
    const vocabMap = new Map<string, number>();
    const tagMap = new Map<string, number>();
    const vocab: string[] = [];
    const tagList: string[] = [];
    const cols: TokenColumns = {
      formIds: new Uint32Array(tokens.length),
      tagIds: new Uint16Array(tokens.length),
      positions: new Uint32Array(tokens.length),
      lengths: new Uint16Array(tokens.length),
    };
    tokens.forEach((t, i) => {
      let formId = vocabMap.get(t.form);
      if (formId === undefined) {
        formId = vocab.length;
        vocabMap.set(t.form, formId);
        vocab.push(t.form);
      }
      let tagId = tagMap.get(t.tag);
      if (tagId === undefined) {
        tagId = tagList.length;
        tagMap.set(t.tag, tagId);
        tagList.push(t.tag);
      }
      cols.formIds[i] = formId;
      cols.tagIds[i] = tagId;
      cols.positions[i] = t.position;
      cols.lengths[i] = t.length;
    });
    return new TokenTable(cols, vocab, tagList);
  }

  form(i: number): string {
    return this.vocab[this.cols.formIds[i]];
  }

  tag(i: number): string {
    return this.tagList[this.cols.tagIds[i]];
  }

  position(i: number): number {
    return this.cols.positions[i];
  }

  tokenLength(i: number): number {
    return this.cols.lengths[i];
  }

  at(i: number): AnalyzedToken {
    return {
      form: this.form(i),
      tag: this.tag(i),
      position: this.cols.positions[i],
      length: this.cols.lengths[i],
    };
  }

  *[Symbol.iterator](): IterableIterator<AnalyzedToken> {
    for (let i = 0; i < this.length; i++) {
      yield this.at(i);
    }
  }
}
