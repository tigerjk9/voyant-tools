// HWPX 파서 테스트 (3-1, AC-6) — 일반 문서·다중 섹션·표 중심 공문·암호화 감지
import JSZip from 'jszip';
import { ingestHwpxFile } from './hwpx';

const HPF = (sections: string[]) => `<?xml version="1.0" encoding="UTF-8"?>
<opf:package xmlns:opf="http://www.idpf.org/2007/opf/">
  <opf:manifest>
    ${sections
      .map(
        (s, i) =>
          `<opf:item id="section${i}" href="Contents/${s}" media-type="application/xml"/>`,
      )
      .join('\n')}
  </opf:manifest>
  <opf:spine>
    ${sections.map((_, i) => `<opf:itemref idref="section${i}"/>`).join('\n')}
  </opf:spine>
</opf:package>`;

const SEC = (body: string) => `<?xml version="1.0" encoding="UTF-8"?>
<hs:sec xmlns:hs="http://www.hancom.co.kr/hwpml/2011/section"
        xmlns:hp="http://www.hancom.co.kr/hwpml/2011/paragraph">
${body}
</hs:sec>`;

const P = (t: string) => `<hp:p><hp:run><hp:t>${t}</hp:t></hp:run></hp:p>`;

async function makeHwpxFile(
  files: Record<string, string>,
  name = 'test.hwpx',
): Promise<File> {
  const zip = new JSZip();
  zip.file('mimetype', 'application/hwp+zip');
  for (const [path, content] of Object.entries(files)) {
    zip.file(path, content);
  }
  const bytes = await zip.generateAsync({ type: 'uint8array' });
  return new File([bytes as BlobPart], name, { type: 'application/hwp+zip' });
}

describe('ingestHwpxFile (3-1, AC-6)', () => {
  it('일반 문서: 문단 텍스트를 순서대로 추출하고 탭/줄바꿈 의미를 보존한다', async () => {
    const file = await makeHwpxFile({
      'Contents/content.hpf': HPF(['section0.xml']),
      'Contents/section0.xml': SEC(
        P('첫 문단입니다.') +
          `<hp:p><hp:run><hp:t>항목<hp:tab/>값<hp:lineBreak/>둘째 줄</hp:t></hp:run></hp:p>`,
      ),
    });
    const doc = await ingestHwpxFile(file);
    expect(doc.title).toBe('test');
    expect(doc.text).toBe('첫 문단입니다.\n항목\t값\n둘째 줄');
  });

  it('다중 섹션: spine 순서대로 전부 순회한다', async () => {
    const file = await makeHwpxFile({
      'Contents/content.hpf': HPF(['section0.xml', 'section1.xml']),
      'Contents/section0.xml': SEC(P('1부 본문')),
      'Contents/section1.xml': SEC(P('2부 본문')),
    });
    const doc = await ingestHwpxFile(file);
    expect(doc.text).toContain('1부 본문');
    expect(doc.text).toContain('2부 본문');
    expect(doc.text.indexOf('1부')).toBeLessThan(doc.text.indexOf('2부'));
  });

  it('표 중심 공문: 표 셀 텍스트를 포함한다 (한국 공문서 대응)', async () => {
    const table = `<hp:p><hp:run><hp:tbl>
      <hp:tr>
        <hp:tc><hp:subList>${P('수신')}</hp:subList></hp:tc>
        <hp:tc><hp:subList>${P('각급 학교장')}</hp:subList></hp:tc>
      </hp:tr>
      <hp:tr>
        <hp:tc><hp:subList>${P('제목')}</hp:subList></hp:tc>
        <hp:tc><hp:subList>${P('학사 일정 안내')}</hp:subList></hp:tc>
      </hp:tr>
    </hp:tbl></hp:run></hp:p>`;
    const file = await makeHwpxFile({
      'Contents/content.hpf': HPF(['section0.xml']),
      'Contents/section0.xml': SEC(P('공문 머리글') + table),
    });
    const doc = await ingestHwpxFile(file);
    for (const cell of ['수신', '각급 학교장', '제목', '학사 일정 안내']) {
      expect(doc.text).toContain(cell);
    }
  });

  it('텍스트 상자(drawText)는 범위 외 — 추출하지 않는다', async () => {
    const file = await makeHwpxFile({
      'Contents/content.hpf': HPF(['section0.xml']),
      'Contents/section0.xml': SEC(
        P('본문') +
          `<hp:p><hp:run><hp:rect><hp:drawText><hp:subList>${P('상자 안 텍스트')}</hp:subList></hp:drawText></hp:rect></hp:run></hp:p>`,
      ),
    });
    const doc = await ingestHwpxFile(file);
    expect(doc.text).toContain('본문');
    expect(doc.text).not.toContain('상자 안 텍스트');
  });

  it('암호화 파일을 감지하고 명확히 안내한다', async () => {
    const file = await makeHwpxFile({
      'META-INF/manifest.xml':
        '<manifest><EncryptionData algorithm="AES"/></manifest>',
      'Contents/content.hpf': HPF(['section0.xml']),
      'Contents/section0.xml': SEC(P('암호화된 본문')),
    });
    await expect(ingestHwpxFile(file)).rejects.toThrow(/암호/);
  });

  it('ZIP이 아닌 파일(.hwp 바이너리 등)은 변환 안내와 함께 거부한다', async () => {
    const file = new File([new Uint8Array([0xd0, 0xcf, 0x11, 0xe0])], 'old.hwp');
    await expect(ingestHwpxFile(file)).rejects.toThrow(/HWPX/);
  });

  it('content.hpf가 없으면 표준 구조 오류를 안내한다', async () => {
    const file = await makeHwpxFile({ 'Contents/other.xml': '<x/>' });
    await expect(ingestHwpxFile(file)).rejects.toThrow(/표준 HWPX/);
  });
});
