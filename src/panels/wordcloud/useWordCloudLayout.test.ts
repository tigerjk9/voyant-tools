// 배치 계획은 순수 산술이므로 d3-cloud(캔버스 의존) 없이 검증한다.
// jsdom에는 canvas 2d 컨텍스트가 없어 실제 레이아웃 실행은 e2e(mobile.spec.ts)에서 다룬다.
import { describe, expect, it } from 'vitest';
import { minFontFor, planCloud } from './useWordCloudLayout';
import type { TermCount } from '../../analysis/types';

/** 지프 분포에 가까운 빈도 — 실제 코퍼스 상위 단어와 비슷한 모양 */
function terms(n: number): TermCount[] {
  return Array.from({ length: n }, (_, i) => ({
    term: ['사랑', '동백꽃', '점순이', '감자', '나무', '마름'][i % 6] + (i < 6 ? '' : i),
    count: Math.max(1, Math.round(500 / (i + 1))),
  }));
}

const TOUCH = { touch: true };
const MOUSE = { touch: false };
/** 데스크톱 3열 그리드의 워드클라우드 패널 실측치 — 모바일과 폭이 거의 같다 */
const DESKTOP_PANEL = { w: 358, h: 291 };
/** 360px 기기의 클라우드 컨테이너 실측치 */
const PHONE = { w: 352, h: 312 };

describe('minFontFor', () => {
  it('터치에서만 하한을 올린다 (폭이 아니라 포인터로 판정)', () => {
    expect(minFontFor(true)).toBe(14);
    expect(minFontFor(false)).toBe(12);
  });
});

describe('planCloud', () => {
  it('데스크톱 패널은 폭이 좁아도 요청한 단어를 다 담는다 (기존 동작 보존)', () => {
    const plan = planCloud(terms(50), DESKTOP_PANEL.w, DESKTOP_PANEL.h, MOUSE);
    expect(plan.terms).toHaveLength(50);
  });

  it('넉넉한 캔버스에서는 터치여도 다 담는다', () => {
    const plan = planCloud(terms(50), 900, 600, TOUCH);
    expect(plan.terms).toHaveLength(50);
  });

  it('터치·좁은 화면에서 다 못 담으면 하위 빈도부터 덜어낸다 (조용한 탈락 대신 의도적 선택)', () => {
    const requested = terms(100);
    const plan = planCloud(requested, PHONE.w, PHONE.h, TOUCH);

    expect(plan.terms.length).toBeLessThan(requested.length);
    // 남긴 단어는 항상 상위 빈도 순 접두사여야 한다
    expect(plan.terms.map((t) => t.term)).toEqual(
      requested.slice(0, plan.terms.length).map((t) => t.term),
    );
  });

  it('아무리 좁아도 최소 개수는 보여준다', () => {
    const plan = planCloud(terms(100), 120, 120, TOUCH);
    expect(plan.terms.length).toBeGreaterThanOrEqual(8);
  });

  it('터치에서는 크기 대비를 지킨다 — 전 단어가 하한 크기로 뭉개지면 안 된다', () => {
    const plan = planCloud(terms(50), PHONE.w, PHONE.h, TOUCH);
    // 최다 빈도 단어가 최소 크기의 2배 이상 — 안 그러면 "크기=빈도" 정보가 사라진다
    expect(plan.maxFont).toBeGreaterThanOrEqual(plan.minFont * 2);
  });

  it('폰트 범위는 항상 [minFont, 72] 안에 있고 역전되지 않는다', () => {
    for (const opts of [TOUCH, MOUSE]) {
      for (const size of [PHONE, DESKTOP_PANEL, { w: 160, h: 160 }, { w: 1200, h: 800 }]) {
        const plan = planCloud(terms(50), size.w, size.h, opts);
        expect(plan.maxFont).toBeGreaterThanOrEqual(plan.minFont);
        expect(plan.maxFont).toBeLessThanOrEqual(72);
      }
    }
  });

  it('캔버스가 넓을수록 최대 폰트가 커진다', () => {
    const small = planCloud(terms(25), 300, 300, MOUSE);
    const large = planCloud(terms(25), 900, 600, MOUSE);
    expect(large.maxFont).toBeGreaterThan(small.maxFont);
  });

  it('단어가 하나뿐이어도 계획이 성립한다', () => {
    const plan = planCloud([{ term: '동백꽃', count: 7 }], PHONE.w, PHONE.h, TOUCH);
    expect(plan.terms).toHaveLength(1);
    expect(plan.maxFont).toBeGreaterThanOrEqual(plan.minFont);
  });

  it('빈 입력은 빈 계획', () => {
    const plan = planCloud([], PHONE.w, PHONE.h, TOUCH);
    expect(plan.terms).toHaveLength(0);
  });
});
