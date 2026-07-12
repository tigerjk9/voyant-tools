// 분석 워커의 메인 스레드 클라이언트 — Comlink 래핑 + 진행률 프록시
import { wrap, proxy, type Remote } from 'comlink';
import type {
  AnalysisWorkerApi,
  AnalyzeInputDoc,
  ModelLoadProgress,
} from './analysis.worker';
import type { AnalyzedCorpus, AnalyzedDocument, AnalyzedToken } from '../types';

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
          '형태소 분석 모델을 불러오지 못했습니다. 네트워크 상태를 확인한 뒤 새로고침해 주세요.',
        );
      }
    },

    async analyze(docs, onProgress) {
      // 배치 수신: 워커가 토큰을 나눠 보내므로 여기서 문서별로 조립한다 (불변 결과 생성).
      // structuredClone은 배치마다 새 문자열을 만들어 대용량에서 GC 스파이크(AC-3)를 유발하므로
      // form/tag를 인터닝해 클론 문자열이 young 세대에서 죽게 한다. 병합은 마지막에 1회.
      const batchesPerDoc: AnalyzedToken[][][] = docs.map(() => []);
      const intern = new Map<string, string>();
      const canon = (s: string): string => {
        const hit = intern.get(s);
        if (hit !== undefined) return hit;
        intern.set(s, s);
        return s;
      };
      const onBatch = proxy((docIndex: number, tokens: AnalyzedToken[]) => {
        const compact: AnalyzedToken[] = new Array(tokens.length);
        for (let i = 0; i < tokens.length; i++) {
          const t = tokens[i];
          compact[i] = {
            form: canon(t.form),
            tag: canon(t.tag),
            position: t.position,
            length: t.length,
          };
        }
        batchesPerDoc[docIndex].push(compact);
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
          tokens: ([] as AnalyzedToken[]).concat(...batchesPerDoc[i]),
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
