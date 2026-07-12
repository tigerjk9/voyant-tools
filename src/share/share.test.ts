import { buildProject, parseProject, type GeulnunProject } from './projectFile';
import { decodeShareHash, encodeShareHash, MAX_COMPRESSED_LENGTH } from './urlShare';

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

describe('urlShare (4-1 ②) — 압축 출력 길이 게이트', () => {
  it('전형적인 산문(소형)은 링크가 생성되고 라운드트립된다', () => {
    const p = project(
      '봄이 오면 산에 들에 진달래가 피고 마을 사람들은 저마다 바쁜 하루를 보낸다. '.repeat(20),
    );
    const hash = encodeShareHash(p);
    expect(hash).not.toBeNull();
    expect(hash!.length).toBeLessThanOrEqual(MAX_COMPRESSED_LENGTH + 3);
    expect(decodeShareHash(hash!)).toEqual(p);
  });

  it('압축 출력이 8,000자를 넘는 장문은 null — 파일 경로로 유도 (최악 케이스)', () => {
    // 반복 없는 고엔트로피 텍스트 — 압축이 거의 안 되는 최악 케이스
    let worst = '';
    for (let i = 0; i < 12_000; i++) {
      worst += String.fromCharCode(0xac00 + ((i * 7919) % 11172));
    }
    expect(encodeShareHash(project(worst))).toBeNull();
  });

  it('잘못된 해시는 null을 반환한다 (크래시 없음)', () => {
    expect(decodeShareHash('')).toBeNull();
    expect(decodeShareHash('#other')).toBeNull();
    expect(decodeShareHash('#d=@@@손상@@@')).toBeNull();
  });
});
