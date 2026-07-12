// 추이 패널 — 단일 문서: 10구간 분포 / 다중 문서: 문서별 비교 (2-4, 2.4 설계 결정)
import { useMemo } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useState } from 'react';
import { Panel } from '../../shared/Panel';
import { useCorpusStore } from '../../corpus/useCorpusStore';
import { termFrequencies, trendForTerm } from '../../analysis/stats';
import { CompareView } from './CompareView';

type Tab = 'trend' | 'compare';

export function TrendsPanel() {
  const corpus = useCorpusStore((s) => s.corpus);
  const filterMode = useCorpusStore((s) => s.filterMode);
  const stopwords = useCorpusStore((s) => s.stopwords);
  const selectedTerm = useCorpusStore((s) => s.selectedTerm);
  const [tab, setTab] = useState<Tab>('trend');
  const canCompare = (corpus?.documents.length ?? 0) >= 2;

  const options = useMemo(
    () => ({ mode: filterMode, stopwords }),
    [filterMode, stopwords],
  );

  // 선택이 없으면 최다 빈도 단어를 기본으로 보여준다
  const term = useMemo(() => {
    if (selectedTerm) return selectedTerm;
    if (!corpus) return null;
    return termFrequencies(corpus, options)[0]?.term ?? null;
  }, [selectedTerm, corpus, options]);

  const trend = useMemo(() => {
    if (!corpus || !term) return null;
    return trendForTerm(corpus, term, options);
  }, [corpus, term, options]);

  const data = useMemo(
    () =>
      trend?.points.map((p) => ({
        label: p.label,
        relative: p.total === 0 ? 0 : Number(((p.count / p.total) * 100).toFixed(2)),
        count: p.count,
      })) ?? [],
    [trend],
  );

  return (
    <Panel
      title={tab === 'compare' ? '문서 비교' : term ? `추이 — ${term}` : '추이'}
      gridArea="trends"
      toolbar={
        canCompare ? (
          <div className="panel-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'trend'}
              className={tab === 'trend' ? 'is-active' : ''}
              onClick={() => setTab('trend')}
            >
              추이
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'compare'}
              className={tab === 'compare' ? 'is-active' : ''}
              onClick={() => setTab('compare')}
            >
              비교
            </button>
          </div>
        ) : undefined
      }
    >
      {tab === 'compare' && canCompare ? (
        <CompareView />
      ) : !trend ? (
        <p className="panel-empty">단어를 선택하면 분포를 보여줍니다.</p>
      ) : (
        <div className="trends-chart" data-testid="trends-chart" data-term={term ?? ''}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 16, bottom: 4, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11 }}
                label={
                  trend.mode === 'single'
                    ? { value: '문서 구간', position: 'insideBottom', offset: -2, fontSize: 11 }
                    : undefined
                }
              />
              <YAxis tick={{ fontSize: 11 }} width={40} unit="%" />
              <Tooltip
                formatter={(value, name, item) =>
                  name === 'relative'
                    ? [`${value}% (${item?.payload?.count ?? 0}회)`, '상대빈도']
                    : [String(value), String(name)]
                }
              />
              <Line
                type="monotone"
                dataKey="relative"
                stroke="var(--color-accent)"
                strokeWidth={2}
                dot={{ r: 3 }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </Panel>
  );
}
