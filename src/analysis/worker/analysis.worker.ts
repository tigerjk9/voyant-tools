// 분석 워커: kiwi-nlp 로딩 + 형태소 분석 (메인 스레드 프리즈 방지 — 필수)
// 결과는 토큰 배치 콜백으로 나눠 전송한다 (1-5 청크 전송, AC-3).
import { expose } from 'comlink';
import { KiwiBuilder, Match, type Kiwi } from 'kiwi-nlp';
import wasmUrl from 'kiwi-nlp/dist/kiwi-wasm.wasm?url';
import {
  buildCodePointToUtf16Map,
  toAnalyzedToken,
  type RawKiwiToken,
} from '../tokenize';
import type { AnalyzedToken } from '../types';

/** 모델 구성 — kiwi-nlp@0.21.0 wasm과 마이너 버전 일치 필수 (docs/spike-kiwi.md §1) */
const MODEL_VERSION = 'v0.21.0';
const MODEL_FILE_NAMES = [
  'sj.morph',
  'sj.knlm',
  'combiningRule.txt',
  'extract.mdl',
  'default.dict',
] as const;
const MODEL_BASE_PATH = '/model/';

/** 문서를 이 길이(UTF-16) 이하 청크로 잘라 분석한다 — 진행률과 배치 전송의 단위 */
const CHUNK_CHARS = 20_000;
/** 배치당 최대 토큰 수 — 메인 스레드 단일 수신 비용을 100ms 이하로 유지 (AC-3) */
const BATCH_TOKENS = 10_000;

/**
 * 분석 매치 옵션: Match.all (입력 정규화 제외).
 * normalizeCoda는 구어체 오타 보정용인데 tokenize가 11% 느려져(AC-2 게이트 실측)
 * 표준 텍스트 위주의 사용 맥락에서는 제외한다. scripts/precompute-demo.mjs와 동기화 유지.
 */
const ANALYZE_MATCH = Match.all;

export interface ModelLoadProgress {
  phase: 'download' | 'build';
  loadedBytes: number;
  totalBytes: number;
}

export interface AnalyzeInputDoc {
  id: string;
  title: string;
  text: string;
}

export interface AnalyzeDocMeta {
  id: string;
  title: string;
  tokenCount: number;
}

let kiwi: Kiwi | null = null;
let modelVersion = '';

async function fetchModelFile(
  url: string,
  onBytes: (delta: number) => void,
): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`모델 파일 다운로드 실패 (HTTP ${res.status}): ${url}`);
  }
  if (!res.body) {
    const buf = new Uint8Array(await res.arrayBuffer());
    onBytes(buf.length);
    return buf;
  }
  const reader = res.body.getReader();
  const parts: Uint8Array[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    received += value.length;
    onBytes(value.length);
  }
  const out = new Uint8Array(received);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

/** 텍스트를 공백 경계에서 청크로 나눈다. 오프셋 보정을 위해 시작 위치를 함께 반환. */
export function splitIntoChunks(text: string, maxChars = CHUNK_CHARS): { start: number; text: string }[] {
  if (text.length <= maxChars) {
    return [{ start: 0, text }];
  }
  const chunks: { start: number; text: string }[] = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + maxChars, text.length);
    if (end < text.length) {
      // 단어를 자르지 않도록 마지막 공백까지 후퇴 (공백이 없으면 그대로 자름)
      const lastSpace = text.lastIndexOf(' ', end);
      const lastNewline = text.lastIndexOf('\n', end);
      const boundary = Math.max(lastSpace, lastNewline);
      if (boundary > start) end = boundary + 1;
    }
    chunks.push({ start, text: text.slice(start, end) });
    start = end;
  }
  return chunks;
}

const api = {
  /** 모델이 준비되었는지 (재호출 시 다운로드 생략 판단용) */
  isReady(): boolean {
    return kiwi !== null;
  },

  /** wasm + 모델 로딩. 진행률 콜백은 Comlink.proxy로 전달된다. */
  async init(onProgress?: (p: ModelLoadProgress) => void): Promise<{ modelVersion: string }> {
    if (kiwi) {
      return { modelVersion };
    }
    const builder = await KiwiBuilder.create(wasmUrl);

    // 전체 크기: HEAD 없이 각 응답의 Content-Length 합산이 불가하므로 실측 값(41.7MB)을 기준치로 사용
    const totalBytes = 43_714_153;
    let loaded = 0;
    const report = () =>
      onProgress?.({ phase: 'download', loadedBytes: Math.min(loaded, totalBytes), totalBytes });

    const buffers = await Promise.all(
      MODEL_FILE_NAMES.map((name) =>
        fetchModelFile(`${MODEL_BASE_PATH}${name}`, (delta) => {
          loaded += delta;
          report();
        }),
      ),
    );

    onProgress?.({ phase: 'build', loadedBytes: totalBytes, totalBytes });
    const modelFiles: Record<string, Uint8Array> = {};
    MODEL_FILE_NAMES.forEach((name, i) => {
      modelFiles[name] = buffers[i];
    });
    kiwi = await builder.build({
      modelFiles,
      modelType: 'knlm',
      loadTypoDict: false,
      loadMultiDict: false,
    });
    // 웜업: 첫 tokenize는 JIT 콜드 스타트로 ~1초 느리다 (spike §4) — 로딩 단계에서 흡수
    kiwi.tokenize('글눈은 한국어 텍스트를 형태소 단위로 분석합니다.', ANALYZE_MATCH);
    modelVersion = `kiwi ${builder.version()} / model ${MODEL_VERSION}`;
    return { modelVersion };
  },

  /**
   * 문서들을 분석한다. 토큰은 onBatch(docIndex, tokens)로 배치 전송하고,
   * 반환값은 문서 메타데이터만 담는다 (대량 결과의 단일 postMessage 방지).
   */
  async analyze(
    docs: AnalyzeInputDoc[],
    onBatch: (docIndex: number, tokens: AnalyzedToken[]) => void,
    onProgress?: (ratio: number) => void,
  ): Promise<{ documents: AnalyzeDocMeta[]; modelVersion: string }> {
    if (!kiwi) {
      throw new Error('모델이 아직 준비되지 않았습니다. init()을 먼저 호출하세요.');
    }
    const totalChars = docs.reduce((s, d) => s + d.text.length, 0) || 1;
    let processedChars = 0;
    const metas: AnalyzeDocMeta[] = [];

    for (let docIndex = 0; docIndex < docs.length; docIndex++) {
      const doc = docs[docIndex];
      let tokenCount = 0;
      let batch: AnalyzedToken[] = [];

      for (const chunk of splitIntoChunks(doc.text)) {
        const raw = kiwi.tokenize(chunk.text, ANALYZE_MATCH) as RawKiwiToken[];
        // 코드포인트 → UTF-16 변환 가드 (비BMP 문자 포함 시에만 테이블 생성)
        const cpMap = buildCodePointToUtf16Map(chunk.text);
        for (const t of raw) {
          const analyzed = toAnalyzedToken(t);
          const startUtf16 = cpMap ? cpMap[t.position] : t.position;
          const endUtf16 = cpMap ? cpMap[t.position + t.length] : t.position + t.length;
          batch.push({
            ...analyzed,
            position: chunk.start + startUtf16,
            length: endUtf16 - startUtf16,
          });
          tokenCount += 1;
          if (batch.length >= BATCH_TOKENS) {
            onBatch(docIndex, batch);
            batch = [];
          }
        }
        processedChars += chunk.text.length;
        onProgress?.(Math.min(processedChars / totalChars, 1));
      }
      if (batch.length > 0) {
        onBatch(docIndex, batch);
      }
      metas.push({ id: doc.id, title: doc.title, tokenCount });
    }
    return { documents: metas, modelVersion };
  },
};

export type AnalysisWorkerApi = typeof api;

expose(api);
