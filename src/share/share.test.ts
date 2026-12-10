import { buildProject, parseProject, type GeulnunProject } from './projectFile';
import {
  decodeShareHash,
  encodeShareHash,
  hasShareHash,
  MAX_COMPRESSED_LENGTH,
  SAFE_COMPRESSED_LENGTH,
} from './urlShare';

function project(text: string): GeulnunProject {
  return buildProject({
    documents: [{ id: 'd1', title: '문서', text }],
    filterMode: 'content',
    stopwords: new Set(['것']),
    topN: 50,
    selectedTerm: '학교',
  });
}

describe('projectFile (4-1 ①, AC-8)', () => {
  it('내보내기 → 가져오기 라운드트립이 동일하다', () => {
    const original = project('학교가 학교를 학교에서');
    const parsed = parseProject(JSON.stringify(original));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.project).toEqual(original);
  });

  it('손상된 JSON을 안내 메시지와 함께 거부한다', () => {
    const parsed = parseProject('{broken');
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.message).toContain('JSON');
  });

  it('글눈 프로젝트가 아닌 JSON을 거부한다', () => {
    const parsed = parseProject(JSON.stringify({ app: 'other', version: 1 }));
    expect(parsed.ok).toBe(false);
  });
});

/** 반복 없는 고엔트로피 한글 — 압축이 거의 안 되는 최악 케이스 */
function incompressible(chars: number): string {
  let out = '';
  for (let i = 0; i < chars; i++) out += String.fromCharCode(0xac00 + ((i * 7919) % 11172));
  return out;
}

describe('urlShare (4-1 ②) — 압축 출력 길이 3단계', () => {
  it('짧은 산문은 경고 없이(ok) 링크가 생성되고 라운드트립된다', () => {
    const p = project(
      '봄이 오면 산에 들에 진달래가 피고 마을 사람들은 저마다 바쁜 하루를 보낸다. '.repeat(20),
    );
    const link = encodeShareHash(p);
    expect(link.kind).toBe('ok');
    if (link.kind === 'too-long') throw new Error('unreachable');
    expect(link.length).toBeLessThanOrEqual(SAFE_COMPRESSED_LENGTH);
    expect(decodeShareHash(link.hash)).toEqual(p);
  });

  it('교실에서 쓰는 분량(단편·연설문 ~1만 자)은 이제 링크로 공유된다 — 예전엔 전부 차단됐다', () => {
    // 한국어는 1자당 압축 출력 ~1.3자라 1만 자면 예전 상한(8,000)을 반드시 넘겼다
    const p = project(incompressible(10_000));
    const link = encodeShareHash(p);

    expect(link.kind).not.toBe('too-long');
    if (link.kind === 'too-long') throw new Error('unreachable');
    expect(link.length).toBeGreaterThan(SAFE_COMPRESSED_LENGTH); // 예전 상한 초과인데도
    expect(decodeShareHash(link.hash)).toEqual(p); // 손실 없이 복원된다
  });

  it('메신저 안전선을 넘으면 링크는 주되 경고(long)를 붙인다', () => {
    const link = encodeShareHash(project(incompressible(10_000)));
    expect(link.kind).toBe('long');
  });

  it('브라우저 상한을 넘는 초장문만 차단(too-long)하고 파일 경로로 유도한다', () => {
    const link = encodeShareHash(project(incompressible(60_000)));
    expect(link.kind).toBe('too-long');
    expect(link.length).toBeGreaterThan(MAX_COMPRESSED_LENGTH);
  });

  it('잘못된 해시는 null을 반환한다 (크래시 없음)', () => {
    expect(decodeShareHash('')).toBeNull();
    expect(decodeShareHash('#other')).toBeNull();
    expect(decodeShareHash('#d=@@@손상@@@')).toBeNull();
  });

  it('잘린 링크는 공유 링크로 인식하되 복원은 실패한다 — 안내 배너 판정 근거', () => {
    const link = encodeShareHash(project('공유 링크가 메신저에서 잘리는 경우를 흉내 낸다.'));
    if (link.kind === 'too-long') throw new Error('짧은 원문이어야 한다');
    const truncated = link.hash.slice(0, Math.floor(link.hash.length / 2));
    expect(hasShareHash(truncated)).toBe(true);
    expect(decodeShareHash(truncated)).toBeNull();
    expect(hasShareHash('#other')).toBe(false);
    expect(hasShareHash('')).toBe(false);
  });
});
