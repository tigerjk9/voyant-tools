// URL 해시 공유 (4-1 ②)
// lz-string compressToEncodedURIComponent 후 "압축 출력 길이"가 게이트 기준이다
// (입력 글자 수 판단 금지 — 한국어 압축비 실측 0.83~3.9배로 변동, 계획서 4-1).
//
// 상한 근거 (실측):
//  - 브라우저: Chromium·Firefox·WebKit 모두 10만 자 해시를 손실 없이 왕복한다.
//    해시는 서버로 전송되지 않으므로 8KB 요청 헤더 한계가 적용되지 않는다.
//  - 메신저: 카카오톡·문자 등은 긴 URL을 절단할 수 있다. 이건 브라우저 한계가 아니라
//    수신 앱의 문제라 "차단"이 아니라 "경고"로 다룬다.
// 따라서 8,000자에서 무조건 막던 예전 방식은 원문 6,000자 남짓부터 링크 공유를 봉쇄했다
// (한국어는 1자당 압축 출력 ~1.3자). 아래처럼 3단계로 나눈다.
import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';
import { parseProject, type GeulnunProject } from './projectFile';

export const SHARE_HASH_PREFIX = '#d=';
/** 이 안쪽이면 메신저까지 안전 — 경고 없이 공유한다 */
export const SAFE_COMPRESSED_LENGTH = 8_000;
/** 브라우저 실측 상한(10만)에 40% 여유를 둔 값. 넘으면 링크를 만들지 않는다. */
export const MAX_COMPRESSED_LENGTH = 60_000;

export type ShareLink =
  /** 어디에 붙여넣어도 안전 */
  | { kind: 'ok'; hash: string; length: number }
  /** 브라우저에서는 정상 동작하지만 일부 메신저가 잘라낼 수 있다 */
  | { kind: 'long'; hash: string; length: number }
  /** 링크로 담기 어렵다 — 프로젝트 파일로 유도 */
  | { kind: 'too-long'; length: number };

/** 공유 링크 생성. 길이에 따라 안전/경고/불가 3단계로 알려준다. */
export function encodeShareHash(project: GeulnunProject): ShareLink {
  const compressed = compressToEncodedURIComponent(JSON.stringify(project));
  const length = compressed.length;
  if (length > MAX_COMPRESSED_LENGTH) {
    return { kind: 'too-long', length };
  }
  const hash = `${SHARE_HASH_PREFIX}${compressed}`;
  return { kind: length > SAFE_COMPRESSED_LENGTH ? 'long' : 'ok', hash, length };
}

/** 공유 링크로 들어왔는지 — 복원 실패(손상·절단)와 "공유 링크 아님"을 구분하는 데 쓴다 */
export function hasShareHash(hash: string): boolean {
  return hash.startsWith(SHARE_HASH_PREFIX);
}

/** location.hash에서 공유 프로젝트를 복원한다. 없거나 손상이면 null. */
export function decodeShareHash(hash: string): GeulnunProject | null {
  if (!hash.startsWith(SHARE_HASH_PREFIX)) {
    return null;
  }
  try {
    const json = decompressFromEncodedURIComponent(hash.slice(SHARE_HASH_PREFIX.length));
    if (!json) return null;
    const parsed = parseProject(json);
    return parsed.ok ? parsed.project : null;
  } catch {
    return null;
  }
}
