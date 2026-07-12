// 예시 코퍼스 목록 (3-3) — 전부 저작권 만료(사후 70년) 또는 공공저작물/자유 라이선스.
// 텍스트 파일은 scripts/fetch-samples.mjs 로 수집한다.

export interface SampleMeta {
  readonly id: string;
  readonly title: string;
  readonly path: string;
  /** 출처·라이선스 (요약 패널 하단 등에 표기) */
  readonly source: string;
}

export const SAMPLES: readonly SampleMeta[] = [
  {
    id: 'dongbaekkot',
    title: '동백꽃 — 김유정',
    path: '/demo/dongbaekkot.txt',
    source: '김유정(1937 사망, 저작권 만료) · 위키문헌',
  },
  {
    id: 'memilkkot',
    title: '메밀꽃 필 무렵 — 이효석',
    path: '/samples/memilkkot.txt',
    source: '이효석(1942 사망, 저작권 만료) · 위키문헌',
  },
  {
    id: 'jeheon',
    title: '제헌헌법 (1948)',
    path: '/samples/jeheon-heonbeop.txt',
    source: '대한민국헌법 제1호 — 공공저작물 · 위키문헌',
  },
  {
    id: 'samil',
    title: '3·1독립선언서 (현대어)',
    path: '/samples/samil-declaration.txt',
    source: '1919 원문 저작권 만료, 현대어 표기 위키문헌(CC BY-SA 4.0)',
  },
  {
    id: 'inaugural19',
    title: '제19대 대통령 취임사 (2017)',
    path: '/samples/inaugural-19th.txt',
    source: '대통령 연설문 — 공공저작물 · 위키문헌',
  },
];
