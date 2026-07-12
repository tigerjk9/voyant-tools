// 빈도표 CSV 생성 (3-6) — Excel 한글 호환을 위해 UTF-8 BOM 포함
import type { TermCount } from '../analysis/types';

function escapeCsv(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function termFrequenciesToCsv(terms: readonly TermCount[]): string {
  const rows = ['﻿단어,빈도'];
  for (const t of terms) {
    rows.push(`${escapeCsv(t.term)},${t.count}`);
  }
  return rows.join('\r\n');
}

export function csvBlob(terms: readonly TermCount[]): Blob {
  return new Blob([termFrequenciesToCsv(terms)], { type: 'text/csv;charset=utf-8' });
}
