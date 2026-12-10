// 전역 상태: 코퍼스 + 패널 연동 선택 상태 (단일 zustand 스토어, 불변 갱신)
import { create } from 'zustand';
import type { AnalyzedCorpus, AnalyzedToken, PosFilterMode } from '../analysis/types';
import { TokenTable } from '../analysis/tokenTable';
import {
  createAnalysisClient,
  isWorkerSupported,
  type AnalysisClient,
  type ModelLoadProgress,
} from '../analysis/worker/workerClient';
import { defaultStopwordSet } from '../analysis/stopwords/ko';
import { validateCorpusInput, type DocumentInput } from './corpusSchema';
import type { GeulnunProject } from '../share/projectFile';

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
  /** 사용자가 배너를 닫을 때 — 회복 가능한 오류만 지운다 */
  clearError: () => void;
  focusReaderAt: (target: ReaderTarget) => void;
  loadModel: () => Promise<void>;
  loadDemoCorpus: () => Promise<void>;
  analyze: (documents: DocumentInput[]) => Promise<void>;
  /** 프로젝트 파일/공유 링크에서 복원 — 설정 적용 후 재분석 (AC-8) */
  importProject: (project: GeulnunProject) => Promise<void>;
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
/** 진행 중인 모델 로딩 — 동시 호출(공유 링크 진입, 로딩 중 분석 요청)이 같은 로딩을 기다리게 한다 */
let initPromise: Promise<void> | null = null;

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
  initPromise = null;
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
  clearError: () => {
    if (get().error?.kind === 'unsupported-browser') return;
    set({ error: null });
  },
  focusReaderAt: (target) => set({ readerTarget: target }),

  loadModel: async () => {
    if (get().modelState === 'ready') return;
    // 이미 로딩 중이면 그 로딩을 기다린다 — 로딩 중 분석 요청이 무산되지 않도록
    if (initPromise) return initPromise;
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
    initPromise = (async () => {
      try {
        await getClient().init((p) => set({ modelProgress: p }));
        set({ modelState: 'ready', modelProgress: null });
      } catch (error) {
        initPromise = null; // 실패 시 재시도 허용
        // 반쯤 초기화된 워커를 재사용하지 않도록 버리고, 다시 시도할 때 새로 만든다
        if (!clientInjected && client) {
          client.terminate();
          client = null;
        }
        set({
          modelState: 'error',
          error: {
            kind: 'model-load-failed',
            message: error instanceof Error ? error.message : '모델 로딩에 실패했습니다.',
          },
        });
      }
    })();
    return initPromise;
  },

  loadDemoCorpus: async () => {
    if (get().corpus) return;
    try {
      const res = await fetch('/demo/demo-analysis.json');
      if (!res.ok) return; // 데모가 없어도 치명적이지 않다
      // 사전 계산 JSON은 토큰을 객체 배열로 저장 — 런타임 컬럼나 테이블로 변환
      const raw = (await res.json()) as {
        documents: { id: string; title: string; text: string; tokens: AnalyzedToken[] }[];
        modelVersion: string;
      };
      const corpus: AnalyzedCorpus = {
        documents: raw.documents.map((d) => ({
          id: d.id,
          title: d.title,
          text: d.text,
          tokens: TokenTable.fromTokens(d.tokens),
        })),
        modelVersion: raw.modelVersion,
      };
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

  importProject: async (project) => {
    // 프로젝트의 설정을 세션에 적용 (사용자의 저장된 불용어는 덮어쓰지 않음 — 영속화 생략)
    set({
      filterMode: project.settings.filterMode,
      stopwords: new Set(project.settings.stopwords),
      topN: project.settings.topN,
    });
    await get().analyze(project.documents);
    if (get().corpusSource === 'user' && project.settings.selectedTerm) {
      set({ selectedTerm: project.settings.selectedTerm });
    }
  },
}));
