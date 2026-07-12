// HWPX(.hwpx) 파서 (3-1, AC-6) — OWPML(KS X 6101) 표준. HWPX는 ZIP+XML이라 브라우저 파싱 가능.
// 범위: 본문 문단 + 표 셀 텍스트 (탭/줄바꿈 의미 보존). 텍스트 상자(그리기 객체)·머리글/
// 바닥글·각주는 범위 외(추출하지 않음). 암호화 파일은 감지 후 안내. 구버전 .hwp 바이너리 미지원.
// jszip은 dynamic import — .hwpx 업로드 시에만 로드된다.
import type { DocumentInput } from '../corpusSchema';

function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `doc-${Math.random().toString(36).slice(2)}`;
}

export class HwpxError extends Error {}

/** hp:t의 mixed content 처리: 텍스트 + <hp:tab/> → \t + <hp:lineBreak/> → \n */
function textFromT(t: Element): string {
  let out = '';
  for (const node of t.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      out += node.nodeValue ?? '';
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const name = (node as Element).localName;
      if (name === 'tab') out += '\t';
      else if (name === 'lineBreak') out += '\n';
    }
  }
  return out;
}

/**
 * 요소를 문서 순서로 순회하며 문단 텍스트를 수집한다.
 * - hp:p(문단) 종료 시 줄바꿈 — 표 셀(hp:tc → subList → p)도 트리 순회로 자연 포함
 * - 그리기 객체 내부 텍스트(텍스트 상자 등: drawText/textBox/shapeObject 계열)는 건너뜀
 */
function collectParagraphs(el: Element, out: string[]): void {
  for (const child of el.children) {
    const name = child.localName;
    if (name === 'drawText' || name === 'textBox' || name === 'shapeComment') {
      continue; // 텍스트 상자류 — 범위 외 (파일 상단 주석 참고)
    }
    if (name === 't') {
      out.push(textFromT(child));
      continue;
    }
    collectParagraphs(child, out);
    if (name === 'p') {
      out.push('\n');
    }
  }
}

function parseXml(xml: string, what: string): Document {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.querySelector('parsererror')) {
    throw new HwpxError(`HWPX 내부 XML(${what})을 해석할 수 없습니다. 파일이 손상되었을 수 있습니다.`);
  }
  return doc;
}

/** content.hpf(OPF)에서 spine 순서의 섹션 파일 경로 목록을 얻는다 (다중 섹션 대응) */
function sectionPathsFromPackage(hpf: Document): string[] {
  const items = new Map<string, string>();
  for (const item of hpf.getElementsByTagNameNS('*', 'item')) {
    const id = item.getAttribute('id');
    const href = item.getAttribute('href');
    if (id && href) items.set(id, href);
  }
  const paths: string[] = [];
  for (const ref of hpf.getElementsByTagNameNS('*', 'itemref')) {
    const idref = ref.getAttribute('idref');
    const href = idref ? items.get(idref) : null;
    if (href && /section\d+\.xml$/i.test(href)) {
      paths.push(href);
    }
  }
  return paths;
}

export async function ingestHwpxFile(file: File): Promise<DocumentInput> {
  const { default: JSZip } = await import('jszip');
  let zip: Awaited<ReturnType<typeof JSZip.loadAsync>>;
  try {
    zip = await JSZip.loadAsync(await file.arrayBuffer());
  } catch {
    throw new HwpxError(
      'HWPX 파일을 열 수 없습니다. 구버전 .hwp(바이너리)는 지원하지 않습니다 — 한글에서 "다른 이름으로 저장 → HWPX"로 변환해 주세요.',
    );
  }

  // 암호화 감지: META-INF/manifest.xml에 암호화 정보가 기록된다
  const manifest = zip.file('META-INF/manifest.xml');
  if (manifest) {
    const manifestXml = await manifest.async('string');
    if (/encrypt/i.test(manifestXml)) {
      throw new HwpxError('암호로 보호된 HWPX 파일입니다. 한글에서 암호를 해제한 뒤 다시 업로드해 주세요.');
    }
  }

  const hpfFile = zip.file('Contents/content.hpf');
  if (!hpfFile) {
    throw new HwpxError(
      '표준 HWPX 구조(Contents/content.hpf)가 아닙니다. 구버전 .hwp라면 한글에서 HWPX로 저장해 주세요.',
    );
  }
  const hpf = parseXml(await hpfFile.async('string'), 'content.hpf');

  // spine 순서대로 섹션 전부 순회 — spine이 비어 있으면 Contents/section*.xml 폴백
  let sectionPaths = sectionPathsFromPackage(hpf);
  if (sectionPaths.length === 0) {
    sectionPaths = Object.keys(zip.files)
      .filter((p) => /^Contents\/section\d+\.xml$/i.test(p))
      .sort();
  }
  if (sectionPaths.length === 0) {
    throw new HwpxError('본문 섹션을 찾을 수 없습니다. 파일이 손상되었을 수 있습니다.');
  }

  const parts: string[] = [];
  for (const rel of sectionPaths) {
    // href는 패키지 루트 기준 상대 경로 (Contents/section0.xml 형태가 일반적)
    const entry = zip.file(rel) ?? zip.file(`Contents/${rel}`);
    if (!entry) continue;
    const sec = parseXml(await entry.async('string'), rel);
    const buf: string[] = [];
    collectParagraphs(sec.documentElement, buf);
    parts.push(buf.join(''));
  }

  const text = parts.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  if (text.length === 0) {
    throw new HwpxError('추출된 텍스트가 없습니다. 문서에 본문이 있는지 확인해 주세요.');
  }
  const title = file.name.replace(/\.[^.]+$/, '') || file.name;
  return { id: newId(), title, text };
}
