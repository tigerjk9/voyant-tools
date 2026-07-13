// d3-cloud 래퍼 — 유지보수 정체 라이브러리이므로 이 모듈로 격리해 교체 가능하게 유지 (2.3)
import { useEffect, useState } from 'react';
import cloud from 'd3-cloud';
import type { TermCount } from '../../analysis/types';

/** 측정(canvas)과 렌더(SVG)에 동일하게 쓰는 폰트 스택 — 불일치가 1순위 실패 모드 (2.3) */
export const CLOUD_FONT = 'Pretendard, "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';

export interface CloudWord {
  text: string;
  count: number;
  size: number;
  x: number;
  y: number;
  rotate: number;
}

export interface CloudLayout {
  words: CloudWord[];
  /** 캔버스가 좁아 의도적으로 제외한 하위 빈도 단어 수. 0이면 요청 전량 배치 (2-2 "탈락 0") */
  omitted: number;
}

/** 글자 높이 대비 행 높이 계수 — 면적 예측용 */
const LINE = 1.28;
/** d3-cloud 나선 패킹이 현실적으로 채우는 캔버스 비율. 넘기면 단어가 탈락한다 */
const FILL = 0.55;
/** 캔버스가 아무리 좁아도 이만큼은 보여준다 */
const MIN_WORDS = 8;
/**
 * 최대 폰트 / 최소 폰트의 목표 배율. 이 대비가 무너지면 모든 단어가 하한 크기로 뭉개져
 * "크기 = 빈도"라는 워드클라우드의 정보 자체가 사라진다 — 좁은 화면에선 단어 수를 줄여 지킨다.
 */
const DYNAMIC_RANGE = 2.4;
/** d3-cloud가 한 틱에서 소비할 최대 ms — 기본값 Infinity는 메인 스레드를 통째로 막는다 */
const TIME_SLICE_MS = 12;
/** 예측이 빗나가 단어가 탈락했을 때의 축소 재시도 상한 */
const MAX_RETRIES = 4;

/**
 * 캔버스 폭이 아니라 "터치 입력인가"로 판정한다 — 데스크톱 3열 그리드의 워드클라우드 패널도
 * 폭이 360px 남짓이라, 폭으로 모바일을 가리면 데스크톱까지 같이 걸린다.
 */
export interface CloudOptions {
  touch: boolean;
}

/** 손가락으로 누를 수 있는 최소 크기 — 마우스 환경은 기존 하한(12px)을 유지한다 */
export function minFontFor(touch: boolean): number {
  return touch ? 14 : 12;
}

/** 터치에서는 단어 간격을 벌려 오터치를 줄인다 */
function paddingFor(touch: boolean): number {
  return touch ? 4 : 2;
}

/**
 * 터치에서는 크기 대비를 지키기 위해 단어 수를 줄인다.
 * 마우스에서는 1(= 대비 요구 없음)이라 예전처럼 최대한 많이 담는다 — 데스크톱 동작 불변.
 */
function rangeTargetFor(touch: boolean): number {
  return touch ? DYNAMIC_RANGE : 1;
}

/** 회전은 0°/90°만 — 작은 한글의 기울임 가독성 저하 방지 (2.3). 결정적 선택. */
function rotationFor(term: string): number {
  let h = 0;
  for (let i = 0; i < term.length; i++) h = (h * 31 + term.charCodeAt(i)) | 0;
  return Math.abs(h) % 10 < 2 ? 90 : 0;
}

/** 글자 폭(em) — 한글·CJK는 전각, 그 외는 대략 0.56em */
function advanceEm(term: string): number {
  let em = 0;
  for (const ch of term) {
    const cp = ch.codePointAt(0) ?? 0;
    const wide =
      (cp >= 0xac00 && cp <= 0xd7a3) || // 한글 음절
      (cp >= 0x1100 && cp <= 0x11ff) || // 한글 자모
      (cp >= 0x3130 && cp <= 0x318f) || // 호환 자모
      (cp >= 0x4e00 && cp <= 0x9fff); // CJK 통합 한자
    em += wide ? 1 : 0.56;
  }
  return em;
}

/** 빈도 → 폰트 크기. sqrt 스케일이라 최다 빈도 단어만 튀지 않는다. */
function scaleFor(
  terms: readonly TermCount[],
  minFont: number,
  maxFont: number,
): (count: number) => number {
  const lo = Math.sqrt(terms[terms.length - 1]?.count ?? 1);
  const hi = Math.sqrt(terms[0]?.count ?? 1);
  return (count) => {
    if (hi === lo) return (minFont + maxFont) / 2;
    const t = (Math.sqrt(count) - lo) / (hi - lo);
    return minFont + t * (maxFont - minFont);
  };
}

function wordArea(term: string, font: number, padding: number): number {
  return (advanceEm(term) * font + 2 * padding) * (font * LINE + 2 * padding);
}

/** 모든 단어의 잉크 면적 합 — maxFont에 대해 단조 증가하므로 이분 탐색이 성립한다 */
function predictedArea(
  terms: readonly TermCount[],
  minFont: number,
  maxFont: number,
  padding: number,
): number {
  const size = scaleFor(terms, minFont, maxFont);
  let area = 0;
  for (const t of terms) area += wordArea(t.term, size(t.count), padding);
  return area;
}

/** 어떤 단어도 캔버스 밖으로 나가지 않는 maxFont 상한 (회전 방향까지 고려) */
function fontCapForFit(
  terms: readonly TermCount[],
  width: number,
  height: number,
  minFont: number,
): number {
  const lo = Math.sqrt(terms[terms.length - 1]?.count ?? 1);
  const hi = Math.sqrt(terms[0]?.count ?? 1);
  let cap = 72;
  for (const t of terms) {
    const rotated = rotationFor(t.term) === 90;
    const along = rotated ? height : width; // 글자가 늘어서는 방향
    const across = rotated ? width : height; // 글자 높이 방향
    const limit = Math.min((along * 0.95) / advanceEm(t.term), (across * 0.95) / LINE);
    // f = minFont + t*(maxFont-minFont) ≤ limit  ⟺  maxFont ≤ minFont + (limit-minFont)/t
    const share = hi === lo ? 0.5 : (Math.sqrt(t.count) - lo) / (hi - lo);
    if (share > 0.001) cap = Math.min(cap, minFont + (limit - minFont) / share);
  }
  return Math.max(minFont, Math.floor(cap));
}

export interface CloudPlan {
  /** 실제로 배치를 시도할 단어들 (면적이 부족하면 상위 빈도만 남긴다) */
  terms: readonly TermCount[];
  minFont: number;
  maxFont: number;
  padding: number;
}

/**
 * 레이아웃을 실행하기 전에 순수 산술로 폰트 크기와 단어 수를 정한다.
 * 예전 구현은 maxFont=72에서 시작해 0.82배씩 줄이며 전체 레이아웃을 반복했다 —
 * 모바일 캔버스에서는 7~9회 재시도(각각 메인 스레드 블로킹)에 단어는 조용히 탈락했다.
 */
export function planCloud(
  terms: readonly TermCount[],
  width: number,
  height: number,
  { touch }: CloudOptions,
): CloudPlan {
  const minFont = minFontFor(touch);
  const padding = paddingFor(touch);
  const budget = width * height * FILL;
  if (terms.length === 0) return { terms, minFont, maxFont: minFont, padding };

  // 1) 목표 크기 대비를 유지한 채 예산에 들어가는 최대 단어 수를 찾는다.
  //    단어를 더할수록 면적은 단조 증가하므로 이분 탐색이 성립한다.
  const target = minFont * rangeTargetFor(touch);
  const fitsAt = (k: number) => predictedArea(terms.slice(0, k), minFont, target, padding) <= budget;
  let keep = terms.length;
  if (!fitsAt(terms.length)) {
    let lo = Math.min(MIN_WORDS, terms.length);
    let hi = terms.length;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (fitsAt(mid)) lo = mid;
      else hi = mid - 1;
    }
    keep = lo;
  }
  const fitted = terms.slice(0, Math.max(Math.min(MIN_WORDS, terms.length), keep));

  // 2) 남긴 단어로 예산을 꽉 채우는 가장 큰 maxFont를 이분 탐색 (여유가 있으면 목표 배율보다 키운다)
  const cap = fontCapForFit(fitted, width, height, minFont);
  let lo = minFont;
  let hi = cap;
  for (let i = 0; i < 18 && hi - lo > 0.5; i++) {
    const mid = (lo + hi) / 2;
    if (predictedArea(fitted, minFont, mid, padding) <= budget) lo = mid;
    else hi = mid;
  }
  return { terms: fitted, minFont, maxFont: Math.max(minFont, Math.floor(lo)), padding };
}

/** 같은 코퍼스면 리사이즈·회전 후에도 같은 구름이 나오도록 배치 난수를 고정한다 */
function seededRandom(terms: readonly TermCount[]): () => number {
  let seed = 0x9e3779b9;
  for (const t of terms) {
    for (let i = 0; i < t.term.length; i++) seed = (Math.imul(seed, 31) + t.term.charCodeAt(i)) | 0;
  }
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface LayoutWord extends cloud.Word {
  count: number;
}

function runLayout(
  plan: CloudPlan,
  width: number,
  height: number,
  maxFont: number,
  signal?: AbortSignal,
): Promise<CloudWord[]> {
  return new Promise((resolve) => {
    const size = scaleFor(plan.terms, plan.minFont, maxFont);
    const layout = cloud<LayoutWord>()
      .size([width, height])
      .words(plan.terms.map((t) => ({ text: t.term, count: t.count })))
      .padding(plan.padding)
      .font(CLOUD_FONT)
      .fontWeight(700)
      .fontSize((d) => size(d.count))
      .rotate((d) => rotationFor(d.text ?? ''))
      .random(seededRandom(plan.terms))
      // 기본값 Infinity면 전체 배치를 한 틱에 끝내며 UI를 멈춘다. 조각내어 양보한다.
      .timeInterval(TIME_SLICE_MS)
      .on('end', (words) => {
        signal?.removeEventListener('abort', onAbort);
        resolve(
          words.map((w) => ({
            text: w.text ?? '',
            count: w.count,
            size: w.size ?? plan.minFont,
            x: w.x ?? 0,
            y: w.y ?? 0,
            rotate: w.rotate ?? 0,
          })),
        );
      });

    // 취소 시 반드시 stop() — 안 그러면 이전 레이아웃이 계속 CPU를 태운다 (모바일 프리즈의 주범)
    function onAbort() {
      layout.stop();
      resolve([]);
    }

    if (signal?.aborted) {
      resolve([]);
      return;
    }
    signal?.addEventListener('abort', onAbort, { once: true });
    layout.start();
  });
}

/**
 * 계획된 단어를 전부 배치할 때까지 폰트를 줄여가며 재시도한다.
 * d3-cloud는 스프라이트에 안 들어가는 단어를 조용히 떨어뜨리므로 개수 비교로 감지한다.
 * planCloud가 미리 크기를 맞춰두므로 보통 0~1회 안에 끝난다.
 */
export async function computeCloudLayout(
  terms: readonly TermCount[],
  width: number,
  height: number,
  options: CloudOptions,
  signal?: AbortSignal,
): Promise<CloudLayout> {
  if (terms.length === 0 || width <= 0 || height <= 0) return { words: [], omitted: 0 };

  const plan = planCloud(terms, width, height, options);
  let maxFont = plan.maxFont;

  for (let attempt = 0; ; attempt++) {
    const words = await runLayout(plan, width, height, maxFont, signal);
    if (signal?.aborted) return { words: [], omitted: 0 };

    const complete = words.length >= plan.terms.length;
    if (complete || attempt >= MAX_RETRIES || maxFont <= plan.minFont) {
      // 재시도를 다 쓰고도 남은 탈락분은 요청 대비 미표시 단어로 보고한다
      return { words, omitted: terms.length - words.length };
    }
    maxFont = Math.max(plan.minFont, Math.floor(maxFont * 0.85));
  }
}

/** 터치 입력 여부 — 마우스를 꽂은 태블릿처럼 도중에 바뀔 수 있어 구독한다 */
export function useCoarsePointer(): boolean {
  const query = '(pointer: coarse)';
  const [coarse, setCoarse] = useState(
    () => typeof window !== 'undefined' && (window.matchMedia?.(query).matches ?? false),
  );
  useEffect(() => {
    const mq = window.matchMedia?.(query);
    if (!mq) return;
    const onChange = () => setCoarse(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return coarse;
}

/** 한글 글리프가 포함된 폰트 로딩을 기다린 뒤에만 true — 폴백 스프라이트 오염 방지 게이트 */
export function useFontsReady(): boolean {
  // 폰트 API가 없는 환경(jsdom 등)은 게이트를 생략한다
  const [ready, setReady] = useState(() => typeof document === 'undefined' || !document.fonts);
  useEffect(() => {
    if (ready) return;
    let cancelled = false;
    Promise.all([
      document.fonts.load(`700 32px ${CLOUD_FONT}`, '가나다라마바사'),
      document.fonts.ready,
    ]).then(() => {
      if (!cancelled) setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [ready]);
  return ready;
}
