// 5패널 대시보드 레이아웃 — CSS grid, <768px에서 1열 스택 (2-1, AC-10 모바일)
import { WordCloudPanel } from '../panels/wordcloud/WordCloudPanel';
import { SummaryPanel } from '../panels/summary/SummaryPanel';
import { TrendsPanel } from '../panels/trends/TrendsPanel';
import { ContextsPanel } from '../panels/contexts/ContextsPanel';
import { ReaderPanel } from '../panels/reader/ReaderPanel';

export function DashboardLayout() {
  return (
    <div className="dashboard" data-testid="dashboard">
      <WordCloudPanel />
      <ReaderPanel />
      <TrendsPanel />
      <SummaryPanel />
      <ContextsPanel />
    </div>
  );
}
