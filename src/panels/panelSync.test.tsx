// 패널 연동 통합 테스트 (2-1 완료 기준: 선택 상태 전파)
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DashboardLayout } from '../app/DashboardLayout';
import { useCorpusStore } from '../corpus/useCorpusStore';
import { toAnalyzedToken } from '../analysis/tokenize';
import { TokenTable } from '../analysis/tokenTable';
import type { AnalyzedCorpus } from '../analysis/types';

const TEXT = '학교가 좋다 학교를 간다';
const TOKENS = [
  { str: '학교', tag: 'NNG', position: 0, length: 2 },
  { str: '가', tag: 'JKS', position: 2, length: 1 },
  { str: '좋', tag: 'VA', position: 4, length: 1 },
  { str: '다', tag: 'EF', position: 5, length: 1 },
  { str: '학교', tag: 'NNG', position: 7, length: 2 },
  { str: '를', tag: 'JKO', position: 9, length: 1 },
  { str: '가', tag: 'VV', position: 11, length: 1 },
  { str: 'ㄴ다', tag: 'EF', position: 11, length: 2 },
].map(toAnalyzedToken);

const corpus: AnalyzedCorpus = {
  documents: [
    { id: 'd1', title: '테스트 문서', text: TEXT, tokens: TokenTable.fromTokens(TOKENS) },
  ],
  modelVersion: 'test',
};

beforeEach(() => {
  useCorpusStore.setState({
    corpus,
    corpusSource: 'user',
    status: 'ready',
    selectedTerm: null,
    filterMode: 'content',
    topN: 50,
    readerTarget: null,
    error: null,
  });
});

describe('5패널 연동 (AC-4)', () => {
  // 저사양/부하 환경에서 userEvent 상호작용이 늘어질 수 있어 여유를 둔다 (기능 검증용)
  it('요약의 단어 클릭 → 문맥·추이·리더가 같은 단어로 갱신된다', { timeout: 15_000 }, async () => {
    const user = userEvent.setup();
    render(<DashboardLayout />);

    // 초기: 문맥 패널은 선택 안내를 보여준다
    expect(screen.getByText(/단어를 선택해 보세요/)).toBeInTheDocument();

    // 요약 패널의 '학교' 클릭
    await user.click(screen.getByRole('button', { name: '학교' }));

    // 전역 상태 갱신
    expect(useCorpusStore.getState().selectedTerm).toBe('학교');

    // 문맥(KWIC): 학교 용례 2건
    const kwicTable = screen.getByTestId('kwic-table');
    expect(kwicTable).toBeInTheDocument();
    expect(screen.getAllByText('학교', { selector: 'td' })).toHaveLength(2);

    // 추이: 선택 단어 제목 반영
    expect(screen.getByTestId('trends-chart')).toHaveAttribute('data-term', '학교');

    // 리더: position/length 기반 하이라이트 2곳
    const reader = screen.getByTestId('reader');
    expect(reader.querySelectorAll('mark')).toHaveLength(2);
  });

  it('KWIC 행 클릭 → 리더 스크롤 타깃 설정', async () => {
    const user = userEvent.setup();
    useCorpusStore.setState({ selectedTerm: '학교' });
    render(<DashboardLayout />);

    const rows = screen.getByTestId('kwic-table').querySelectorAll('tbody tr');
    expect(rows.length).toBe(2);
    await user.click(rows[1]);
    expect(useCorpusStore.getState().readerTarget).toEqual({ docIndex: 0, position: 7 });
  });

  it('요약 패널이 형태소 기준 통계를 보여준다', () => {
    render(<DashboardLayout />);
    // content 모드: 학교2 + 좋다1 + 가다1 = 4 토큰... 단, 불용어(좋다·가다 아님) 기본 목록 확인
    // 기본 불용어에 '가다'가 포함되므로 표시 토큰은 학교2+좋다1 = 3
    expect(screen.getByText('문서')).toBeInTheDocument();
    expect(screen.getByText(/어휘 다양성/)).toBeInTheDocument();
  });

  it('요약 패널 하단에 문서 구성 테이블을 보여준다 (④)', () => {
    render(<DashboardLayout />);
    const table = screen.getByTestId('doc-stats-table');
    expect(table).toBeInTheDocument();
    expect(table).toHaveTextContent('테스트 문서');
    expect(table).toHaveTextContent('TTR');
  });
});
