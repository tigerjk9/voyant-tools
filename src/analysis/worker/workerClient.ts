// 분석 워커의 메인 스레드 클라이언트 — Comlink 래핑 + 진행률 프록시
// 토큰은 컬럼나 배치(typed array)로 수신해 메인 스레드 객체·GC 부담을 상수화한다 (AC-3).
import { wrap, proxy, type Remote } from 'comlink';
import type {
  AnalysisWorkerApi,
  AnalyzeInputDoc,
  ColumnarBatch,
  ModelLoadProgress,
} from './analysis.worker';
import type { AnalyzedCorpus, AnalyzedDocument } from '../types';
import { TokenTable, type TokenColumns } from '../tokenTable';

export type { ModelLoadProgress } from './analysis.worker';

export interface AnalysisClient {
  init(onProgress?: (p: ModelLoadProgress) => void): Promise<{ modelVersion: string }>;
  analyze(
    docs: AnalyzeInputDoc[],
    onProgress?: (ratio: number) => void,
  ): Promise<AnalyzedCorpus>;
  terminate(): void;
}

/** 워커 생성이 불가능한 환경(미지원 브라우저) 감지용 */
export function isWorkerSupported(): boolean {
  return typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined';
}

export function createAnalysisClient(): AnalysisClient {
  const worker = new Worker(new URL('./analysis.worker.ts', import.meta.url), {
    type: 'module',
  });
  const remote: Remote<AnalysisWorkerApi> = wrap<AnalysisWorkerApi>(worker);

  return {
    async init(onProgress) {
      try {
        return await remote.init(onProgress ? proxy(onProgress) : undefined);
      } catch (error) {
        console.error('모델 로딩 실패:', error);
        throw new Error(
          '형태소 분석 모델을 불러오지 못했습니다. 네트워크 상태를 확인한 뒤 다시 시도해 주세요.',
        );
      }
    },

    async analyze(docs, onProgress) {
      // 배치 수신: typed array 컬럼을 문서별로 모아두고 완료 시 1회 병합한다.
      // 어휘·태그 사전은 코퍼스 공유 — 배치의 델타만 이어 붙인다.
      const partsPerDoc: TokenColumns[][] = docs.map(() => []);
      const vocab: string[] = [];
      const tags: string[] = [];
      const onBatch = proxy((docIndex: number, batch: ColumnarBatch) => {
        partsPerDoc[docIndex].push({
          formIds: batch.formIds,
          tagIds: batch.tagIds,
          positions: batch.positions,
          lengths: batch.lengths,
        });
        vocab.push(...batch.newVocab);
        tags.push(...batch.newTags);
      });
      try {
        const result = await remote.analyze(
          docs,
          onBatch,
          onProgress ? proxy(onProgress) : undefined,
        );
        const documents: AnalyzedDocument[] = result.documents.map((meta, i) => ({
          id: meta.id,
          title: meta.title,
          text: docs[i].text,
          tokens: TokenTable.concatColumns(partsPerDoc[i], vocab, tags),
        }));
        return { documents, modelVersion: result.modelVersion };
      } catch (error) {
        console.error('분석 실패:', error);
        throw new Error('텍스트 분석 중 오류가 발생했습니다. 입력을 확인한 뒤 다시 시도해 주세요.');
      }
    },

    terminate() {
      worker.terminate();
    },
  };
}
