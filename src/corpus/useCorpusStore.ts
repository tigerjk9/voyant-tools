// 전역 상태: 코퍼스 + 패널 연동 선택 상태 (단일 zustand 스토어, 불변 갱신)
import { create } from 'zustand';
import type { AnalyzedCorpus, PosFilterMode } from '../analysis/types';
import {
  createAnalysisClient,
  isWorkerSupported,
  type AnalysisClient,
  type ModelLoadProgress,
} from '../analysis/worker/workerClient';
import { defaultStopwordSet } from '../analysis/stopwords/ko';
import { validateCorpusInput, type DocumentInput } from './corpusSchema';

/** 코퍼스 수명주기 (모델 로딩과 별개) */
export type CorpusStatus = 'idle' | 'analyzing' | 'ready';
export type ModelState = 'idle' | 'loading' | 'ready' | 'error';
export type AppErrorKind =
  | 'unsupported-browser'
  | 'model-load-failed'
  | 'analysis-failed'
  | 'invalid-input';

export interface ReaderTarget {
  docIndex: number;
  position: number;
}

interface CorpusState {
  status: CorpusStatus;
  modelState: ModelState;
  modelProgress: ModelLoadProgress | null;
  analysisProgress: number;
  error: { kind: AppErrorKind; message: string } | null;
  corpus: AnalyzedCorpus | null;
  /** 현재 코퍼스가 데모(사전 계산)인지 사용자 분석 결과인지 */
  corpusSource: 'demo' | 'user' | null;
  // 패널 연동 상태
  selectedTerm: string | null;
  filterMode: PosFilterMode;
  stopwords: ReadonlySet<string>;
  topN: number;
  /** KWIC 클릭 → 리더 스크롤 연동 */
  readerTarget: ReaderTarget | null;
  // 액션
  selectTerm: (term: string | null) => void;
  setFilterMode: (mode: PosFilterMode) => void;
  setTopN: (n: number) => void;
  setStopwords: (words: readonly string[]) => void;
  resetStopwords: () => void;
  /** 파서 실패 등 스토어 밖에서 발생한 입력 오류를 배너로 알린다 */
  setInputError: (message: string) => void;
  focusReaderAt: (target: ReaderTarget) => void;
  loadModel: () => Promise<void>;
  loadDemoCorpus: () => Promise<void>;
  analyze: (documents: DocumentInput[]) => Promise<void>;
}

const STOPWORDS_STORAGE_KEY = 'geulnun.stopwords.v1';

function loadStopwords(): ReadonlySet<string> {
  try {
    const raw = localStorage.getItem(STOPWORDS_STORAGE_KEY);
    if (raw) {
      const arr: unknown = JSON.parse(raw);
      if (Array.isArray(arr)) {
        return new Set(arr.filter((w): w is string => typeof w === 'string'));
      }
    }
  } catch {
    // localStorage 접근 불가(프라이빗 모드 등) — 기본값 사용
  }
  return defaultStopwordSet();
}

function persistStopwords(words: ReadonlySet<string>): void {
  try {
    localStorage.setItem(STOPWORDS_STORAGE_KEY, JSON.stringify([...words]));
  } catch {
    // 저장 실패는 치명적이지 않다
  }
}

let client: AnalysisClient | null = null;
let clientInjected = false;

function getClient(): AnalysisClient {
  if (!client) {
    client = createAnalysisClient();
  }
  return client;
}

/** 테스트에서 워커 클라이언트를 대체하기 위한 주입 지점 (환경 지원 체크도 우회) */
export function injectAnalysisClientForTest(fake: AnalysisClient | null): void {
  client = fake;
  clientInjected = fake !== null;
}

export const useCorpusStore = create<CorpusState>((set, get) => ({
  status: 'idle',
  modelState: 'idle',
  modelProgress: null,
  analysisProgress: 0,
  error: null,
  corpus: null,
  corpusSource: null,
  selectedTerm: null,
  filterMode: 'content',
  stopwords: loadStopwords(),
  topN: 50,
  readerTarget: null,

  selectTerm: (term) => set({ selectedTerm: term, readerTarget: null }),
  setFilterMode: (mode) => set({ filterMode: mode, selectedTerm: null }),
  setTopN: (n) => set({ topN: n }),
  setStopwords: (words) => {
    const next = new Set(words.map((w) => w.trim()).filter(Boolean));
    persistStopwords(next);
    set({ stopwords: next, selectedTerm: null });
  },
  resetStopwords: () => {
    try {
      localStorage.removeItem(STOPWORDS_STORAGE_KEY);
    } catch {
      // 무시
    }
    set({ stopwords: defaultStopwordSet(), selectedTerm: null });
  },
  setInputError: (message) => set({ error: { kind: 'invalid-input', message } }),
  focusReaderAt: (target) => set({ readerTarget: target }),

  loadModel: async () => {
    const { modelState } = get();
    if (modelState === 'ready' || modelState === 'loading') return;
    if (!clientInjected && !isWorkerSupported()) {
      set({
        modelState: 'error',
        error: {
          kind: 'unsupported-browser',
          message:
            '이 브라우저는 웹 워커/WebAssembly를 지원하지 않습니다. 최신 Chrome, Edge, Firefox, Safari(16.4+)를 사용해 주세요.',
        },
      });
      return;
    }
    set({ modelState: 'loading', error: null });
    try {
      await getClient().init((p) => set({ modelProgress: p }));
      set({ modelState: 'ready', modelProgress: null });
    } catch (error) {
      set({
        modelState: 'error',
        error: {
          kind: 'model-load-failed',
          message: error instanceof Error ? error.message : '모델 로딩에 실패했습니다.',
        },
      });
    }
  },

  loadDemoCorpus: async () => {
    if (get().corpus) return;
    try {
      const res = await fetch('/demo/demo-analysis.json');
      if (!res.ok) return; // 데모가 없어도 치명적이지 않다
      const corpus = (await res.json()) as AnalyzedCorpus;
      // 사용자 분석이 먼저 끝났으면 데모로 덮어쓰지 않는다
      if (!get().corpus) {
        set({ corpus, corpusSource: 'demo', status: 'ready' });
      }
    } catch {
      // 데모 로딩 실패는 조용히 무시 (첫 방문 경험 보조 기능)
    }
  },

  analyze: async (documents) => {
    const validated = validateCorpusInput({ documents });
    if (!validated.ok) {
      set({ error: { kind: 'invalid-input', message: validated.message } });
      return;
    }
    if (get().modelState !== 'ready') {
      await get().loadModel();
      if (get().modelState !== 'ready') return; // 로딩 실패 — 에러 상태 유지
    }
    set({ status: 'analyzing', analysisProgress: 0, error: null });
    try {
      const corpus = await getClient().analyze(validated.corpus.documents, (ratio) =>
        set({ analysisProgress: ratio }),
      );
      // 성능 계측 마커: 여기까지가 "분석", 아래 set()부터 최초 대시보드 렌더 (e2e AC-3 분류 기준)
      performance.mark?.('geulnun:analysis-complete');
      set({
        corpus,
        corpusSource: 'user',
        status: 'ready',
        selectedTerm: null,
        readerTarget: null,
        analysisProgress: 1,
      });
    } catch (error) {
      set({
        status: get().corpus ? 'ready' : 'idle',
        error: {
          kind: 'analysis-failed',
          message: error instanceof Error ? error.message : '분석에 실패했습니다.',
        },
      });
    }
  },
}));
