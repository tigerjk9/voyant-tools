// URL 해시 공유 (4-1 ②) — 소형 텍스트 한정.
// lz-string compressToEncodedURIComponent 후 "압축 출력 길이"가 게이트 기준이다
// (입력 글자 수 판단 금지 — 한국어 압축비 실측 0.83~3.9배로 변동, 계획서 4-1).
// 근거: 브라우저 URL 한계 Chrome ~32k/Safari ~80k/범용 2k, 메신저 프리뷰 절단 → 8,000자 상한.
import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';
import { parseProject, type GeulnunProject } from './projectFile';

export const SHARE_HASH_PREFIX = '#d=';
export const MAX_COMPRESSED_LENGTH = 8_000;

/**
 * 공유 URL 생성. 압축 출력이 8,000자를 넘으면 null — 호출부는 프로젝트 파일 경로로 유도한다.
 */
export function encodeShareHash(project: GeulnunProject): string | null {
  const compressed = compressToEncodedURIComponent(JSON.stringify(project));
  if (compressed.length > MAX_COMPRESSED_LENGTH) {
    return null;
  }
  return `${SHARE_HASH_PREFIX}${compressed}`;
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
