import type { ReactNode } from 'react';

interface PanelProps {
  title: string;
  gridArea: string;
  /** 제목 오른쪽에 붙는 컨트롤 (슬라이더, 셀렉트 등) */
  toolbar?: ReactNode;
  /** 포커스 가능한 자식이 없는 스크롤 본문(리더 등)은 키보드 스크롤을 위해 true (WCAG 2.1.1) */
  bodyFocusable?: boolean;
  /** 본문 스크롤·패딩을 바꿔야 하는 패널(워드클라우드)용 수정자 클래스 */
  bodyClassName?: string;
  children: ReactNode;
}

/** 5패널 공용 크롬: 제목 + 툴바 + 스크롤 본문 */
export function Panel({
  title,
  gridArea,
  toolbar,
  bodyFocusable,
  bodyClassName,
  children,
}: PanelProps) {
  return (
    <section className="panel" style={{ gridArea }} aria-label={title}>
      <header className="panel-header">
        <h2>{title}</h2>
        {toolbar ? <div className="panel-toolbar">{toolbar}</div> : null}
      </header>
      <div
        className={bodyClassName ? `panel-body ${bodyClassName}` : 'panel-body'}
        tabIndex={bodyFocusable ? 0 : undefined}
      >
        {children}
      </div>
    </section>
  );
}
