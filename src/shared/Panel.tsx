import type { ReactNode } from 'react';

interface PanelProps {
  title: string;
  gridArea: string;
  /** 제목 오른쪽에 붙는 컨트롤 (슬라이더, 셀렉트 등) */
  toolbar?: ReactNode;
  children: ReactNode;
}

/** 5패널 공용 크롬: 제목 + 툴바 + 스크롤 본문 */
export function Panel({ title, gridArea, toolbar, children }: PanelProps) {
  return (
    <section className="panel" style={{ gridArea }} aria-label={title}>
      <header className="panel-header">
        <h2>{title}</h2>
        {toolbar ? <div className="panel-toolbar">{toolbar}</div> : null}
      </header>
      <div className="panel-body">{children}</div>
    </section>
  );
}
