// ③ 다중 파일 업로드 대기 UX — 즉시 분석 금지, 대기 목록·개별 삭제·일괄 분석
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CorpusInput } from './CorpusInput';
import { injectAnalysisClientForTest, useCorpusStore } from './useCorpusStore';
import type { AnalysisClient } from '../analysis/worker/workerClient';
import { TokenTable } from '../analysis/tokenTable';

function makeFakeClient(): AnalysisClient & { analyzedDocs: () => string[][] } {
  const calls: string[][] = [];
  return {
    init: vi.fn(async () => ({ modelVersion: 'fake' })),
    analyze: vi.fn<AnalysisClient['analyze']>(async (docs) => {
      calls.push(docs.map((d) => d.title));
      return {
        documents: docs.map((d) => ({
          id: d.id,
          title: d.title,
          text: d.text,
          tokens: TokenTable.fromTokens([]),
        })),
        modelVersion: 'fake',
      };
    }),
    terminate: vi.fn(),
    analyzedDocs: () => calls,
  };
}

let client: ReturnType<typeof makeFakeClient>;

beforeEach(() => {
  useCorpusStore.setState({
    status: 'idle',
    modelState: 'idle',
    modelProgress: null,
    analysisProgress: 0,
    error: null,
    corpus: null,
    corpusSource: null,
    selectedTerm: null,
  });
  client = makeFakeClient();
  injectAnalysisClientForTest(client);
});

afterEach(() => {
  injectAnalysisClientForTest(null);
});

describe('CorpusInput 파일 스테이징 (③)', () => {
  it('빈 상태에서는 분석하기 버튼이 비활성화된다', () => {
    render(<CorpusInput />);
    expect(screen.getByRole('button', { name: /분석하기/ })).toBeDisabled();
  });

  it('파일 선택 시 즉시 분석하지 않고 대기 카드를 보여준다', async () => {
    const user = userEvent.setup();
    render(<CorpusInput />);
    const input = screen.getByLabelText(/파일 추가/);
    await user.upload(input, [
      new File(['첫 문서 내용'], '문서A.txt', { type: 'text/plain' }),
      new File(['둘째 문서 내용'], '문서B.txt', { type: 'text/plain' }),
    ]);
    // 즉시 분석 금지
    expect(client.analyze).not.toHaveBeenCalled();
    // 대기 카드 2장 (파일명 + 확장자 뱃지)
    expect(screen.getByText('문서A.txt')).toBeInTheDocument();
    expect(screen.getByText('문서B.txt')).toBeInTheDocument();
    expect(screen.getAllByText(/TXT ·/)).toHaveLength(2);
    // 버튼 라벨에 대기 개수 반영 + 활성화
    expect(screen.getByRole('button', { name: /분석하기 \(파일 2개\)/ })).toBeEnabled();
  });

  it('X 버튼으로 개별 파일을 대기 목록에서 뺄 수 있다', async () => {
    const user = userEvent.setup();
    render(<CorpusInput />);
    await user.upload(screen.getByLabelText(/파일 추가/), [
      new File(['가'], 'A.txt', { type: 'text/plain' }),
      new File(['나'], 'B.txt', { type: 'text/plain' }),
    ]);
    await user.click(screen.getByRole('button', { name: 'A.txt 대기 목록에서 제거' }));
    expect(screen.queryByText('A.txt')).not.toBeInTheDocument();
    expect(screen.getByText('B.txt')).toBeInTheDocument();
  });

  it('분석하기 클릭 시 대기 파일 + 붙여넣은 텍스트를 합쳐 분석하고 목록을 비운다', async () => {
    const user = userEvent.setup();
    render(<CorpusInput />);
    await user.type(screen.getByLabelText('분석할 텍스트'), '붙여넣은 본문');
    await user.upload(screen.getByLabelText(/파일 추가/), [
      new File(['파일 본문'], '수업자료.txt', { type: 'text/plain' }),
    ]);
    await user.click(screen.getByRole('button', { name: /분석하기/ }));
    await waitFor(() => expect(client.analyze).toHaveBeenCalledTimes(1));
    expect(client.analyzedDocs()[0]).toEqual(['붙여넣은 텍스트', '수업자료']);
    // 성공 후 대기 목록 비움
    await waitFor(() => expect(screen.queryByText('수업자료.txt')).not.toBeInTheDocument());
  });

  it('지원하지 않는 확장자는 안내와 함께 제외한다', async () => {
    // applyAccept: false — input의 accept 필터를 끄고 컴포넌트의 확장자 검사 로직을 직접 검증
    const user = userEvent.setup({ applyAccept: false });
    render(<CorpusInput />);
    const input = screen.getByLabelText(/파일 추가/);
    await user.upload(input, [new File(['x'], '옛문서.hwp')]);
    expect(screen.queryByText('옛문서.hwp')).not.toBeInTheDocument();
    expect(useCorpusStore.getState().error?.message).toContain('옛문서.hwp');
  });
});
