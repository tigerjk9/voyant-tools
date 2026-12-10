import { act } from '@testing-library/react';
import { injectAnalysisClientForTest, useCorpusStore } from './useCorpusStore';
import type { AnalysisClient } from '../analysis/worker/workerClient';
import { toAnalyzedToken } from '../analysis/tokenize';
import { TokenTable } from '../analysis/tokenTable';

const FAKE_TOKENS = TokenTable.fromTokens(
  [
    { str: '학교', tag: 'NNG', position: 0, length: 2 },
    { str: '가', tag: 'JKS', position: 2, length: 1 },
  ].map(toAnalyzedToken),
);

function makeFakeClient(overrides: Partial<AnalysisClient> = {}): AnalysisClient {
  return {
    init: vi.fn(async (onProgress) => {
      onProgress?.({ phase: 'download', loadedBytes: 10, totalBytes: 100 });
      return { modelVersion: 'fake' };
    }),
    analyze: vi.fn<AnalysisClient['analyze']>(async (docs, onProgress) => {
      onProgress?.(1);
      return {
        documents: docs.map((d) => ({
          id: d.id,
          title: d.title,
          text: d.text,
          tokens: FAKE_TOKENS,
        })),
        modelVersion: 'fake',
      };
    }),
    terminate: vi.fn(),
    ...overrides,
  };
}

function resetStore() {
  useCorpusStore.setState({
    status: 'idle',
    modelState: 'idle',
    modelProgress: null,
    analysisProgress: 0,
    error: null,
    corpus: null,
    corpusSource: null,
    selectedTerm: null,
    filterMode: 'content',
    topN: 50,
    readerTarget: null,
  });
}

describe('useCorpusStore (2-1 연동 상태)', () => {
  beforeEach(() => {
    resetStore();
    injectAnalysisClientForTest(makeFakeClient());
  });

  afterEach(() => {
    injectAnalysisClientForTest(null);
  });

  it('analyze: 검증 → 모델 로딩 → 분석 → ready 상태 전이', async () => {
    await act(() =>
      useCorpusStore.getState().analyze([{ id: 'd1', title: '문서', text: '학교가' }]),
    );
    const s = useCorpusStore.getState();
    expect(s.status).toBe('ready');
    expect(s.modelState).toBe('ready');
    expect(s.corpusSource).toBe('user');
    expect(s.corpus?.documents[0].tokens).toHaveLength(2);
    expect(s.error).toBeNull();
  });

  it('잘못된 입력이면 분석 없이 안내 메시지를 남긴다 (AC-5)', async () => {
    await act(() => useCorpusStore.getState().analyze([{ id: 'd1', title: '문서', text: '  ' }]));
    const s = useCorpusStore.getState();
    expect(s.error?.kind).toBe('invalid-input');
    expect(s.corpus).toBeNull();
  });

  it('모델 로딩 실패 시 modelState=error가 된다 (AC-10)', async () => {
    injectAnalysisClientForTest(
      makeFakeClient({
        init: vi.fn(async () => {
          throw new Error('네트워크 오류');
        }),
      }),
    );
    await act(() => useCorpusStore.getState().loadModel());
    const s = useCorpusStore.getState();
    expect(s.modelState).toBe('error');
    expect(s.error?.kind).toBe('model-load-failed');
  });

  it('모델 로딩 실패 뒤 다시 부르면 재시도해 ready가 된다', async () => {
    let attempts = 0;
    injectAnalysisClientForTest(
      makeFakeClient({
        init: vi.fn(async () => {
          attempts += 1;
          if (attempts === 1) throw new Error('네트워크 오류');
          return { modelVersion: 'fake' };
        }),
      }),
    );
    await act(() => useCorpusStore.getState().loadModel());
    expect(useCorpusStore.getState().modelState).toBe('error');
    await act(() => useCorpusStore.getState().loadModel());
    const s = useCorpusStore.getState();
    expect(attempts).toBe(2);
    expect(s.modelState).toBe('ready');
    expect(s.error).toBeNull();
  });

  it('clearError는 회복 가능한 오류만 지운다', () => {
    useCorpusStore.getState().setInputError('파일을 읽지 못했습니다.');
    useCorpusStore.getState().clearError();
    expect(useCorpusStore.getState().error).toBeNull();
    useCorpusStore.setState({ error: { kind: 'unsupported-browser', message: '미지원' } });
    useCorpusStore.getState().clearError();
    expect(useCorpusStore.getState().error?.kind).toBe('unsupported-browser');
  });

  it('selectTerm은 전역 선택 상태를 갱신한다 (패널 연동)', () => {
    useCorpusStore.getState().selectTerm('학교');
    expect(useCorpusStore.getState().selectedTerm).toBe('학교');
  });

  it('필터 모드 변경 시 선택을 초기화한다', () => {
    useCorpusStore.getState().selectTerm('학교');
    useCorpusStore.getState().setFilterMode('nouns');
    const s = useCorpusStore.getState();
    expect(s.filterMode).toBe('nouns');
    expect(s.selectedTerm).toBeNull();
  });

  it('사용자 분석 결과가 있으면 데모 코퍼스로 덮어쓰지 않는다 (2-8)', async () => {
    await act(() =>
      useCorpusStore.getState().analyze([{ id: 'd1', title: '문서', text: '학교가' }]),
    );
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    await act(() => useCorpusStore.getState().loadDemoCorpus());
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(useCorpusStore.getState().corpusSource).toBe('user');
    fetchSpy.mockRestore();
  });

  it('focusReaderAt은 리더 스크롤 타깃을 설정한다 (KWIC → 리더)', () => {
    useCorpusStore.getState().focusReaderAt({ docIndex: 0, position: 42 });
    expect(useCorpusStore.getState().readerTarget).toEqual({ docIndex: 0, position: 42 });
  });

  it('setStopwords는 localStorage에 저장한다 — 새로고침 후 유지 (3-4)', () => {
    useCorpusStore.getState().setStopwords(['것', ' 커스텀 ', '']);
    const stored = JSON.parse(localStorage.getItem('geulnun.stopwords.v1') ?? '[]') as string[];
    expect(stored).toEqual(['것', '커스텀']); // 트리밍 + 빈 값 제거
    expect(useCorpusStore.getState().stopwords.has('커스텀')).toBe(true);
  });

  it('resetStopwords는 기본값으로 되돌리고 저장분을 지운다 (3-4)', () => {
    useCorpusStore.getState().setStopwords(['커스텀']);
    useCorpusStore.getState().resetStopwords();
    expect(localStorage.getItem('geulnun.stopwords.v1')).toBeNull();
    expect(useCorpusStore.getState().stopwords.has('커스텀')).toBe(false);
    expect(useCorpusStore.getState().stopwords.has('것')).toBe(true); // 기본 목록
  });

  it('setInputError는 파서 오류를 배너용 에러로 노출한다', () => {
    useCorpusStore.getState().setInputError('암호로 보호된 HWPX 파일입니다.');
    expect(useCorpusStore.getState().error).toEqual({
      kind: 'invalid-input',
      message: '암호로 보호된 HWPX 파일입니다.',
    });
  });
});
