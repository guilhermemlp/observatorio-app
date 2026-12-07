import { CYCLE_FIELD_GROUPS } from '../domain/cycle';
import {
  ALL_DIMENSION_IDS,
  DIMENSIONS_BY_ID,
  getDimensionValueLabel,
} from '../domain/dimensions';
import type { ObservatorioBackup, ObservatorioStore } from '../domain/types';

const UTF8_BOM = '\uFEFF';
const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

export function sanitizeCsvCell(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  let text = Array.isArray(raw) ? raw.join(' | ') : String(raw);
  text = text.replace(/\r?\n/g, ' ').trim();
  if (FORMULA_PREFIX_RE.test(text)) {
    text = `'${text}`;
  }
  const escaped = text.replace(/"/g, '""');
  if (/[;"\n\r]/.test(escaped) || escaped.startsWith("'")) {
    return `"${escaped}"`;
  }
  return escaped;
}

export function buildBackupJson(store: ObservatorioStore): string {
  const payload: ObservatorioBackup = {
    format: 'observatorio-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: store,
  };
  return JSON.stringify(payload, null, 2);
}

export function buildDailyEntriesCsv(store: ObservatorioStore): string {
  const headers: string[] = ['Data'];
  for (const dimId of ALL_DIMENSION_IDS) {
    const def = DIMENSIONS_BY_ID[dimId];
    headers.push(`${def.title} - Resposta`);
    for (const detail of def.details) {
      headers.push(`${def.title} - ${detail.label}`);
    }
  }

  const dates = Object.keys(store.dailyEntries).sort((a, b) => b.localeCompare(a));
  const lines: string[] = [headers.map(sanitizeCsvCell).join(';')];

  for (const date of dates) {
    const entry = store.dailyEntries[date];
    const row: string[] = [sanitizeCsvCell(entry.date)];
    for (const dimId of ALL_DIMENSION_IDS) {
      const def = DIMENSIONS_BY_ID[dimId];
      const res = entry.responses[dimId];
      const mainLabel =
        res?.value !== undefined ? getDimensionValueLabel(dimId, res.value) : '';
      row.push(sanitizeCsvCell(mainLabel));
      for (const detail of def.details) {
        const val = res?.details?.[detail.key];
        row.push(sanitizeCsvCell(val ?? ''));
      }
    }
    lines.push(row.join(';'));
  }

  return UTF8_BOM + lines.join('\r\n');
}

export function buildCycleCsv(store: ObservatorioStore): string {
  const allFields = CYCLE_FIELD_GROUPS.flatMap((g) => g.fields);
  const headers = ['Data', ...allFields.map((f) => f.label)];
  const dates = Object.keys(store.cycleEntries).sort((a, b) => b.localeCompare(a));
  const lines: string[] = [headers.map(sanitizeCsvCell).join(';')];

  for (const date of dates) {
    const entry = store.cycleEntries[date];
    const row: string[] = [sanitizeCsvCell(entry.date)];
    for (const field of allFields) {
      const rawVal = entry[field.key];
      if (typeof rawVal === 'boolean') {
        row.push(sanitizeCsvCell(rawVal ? 'Sim' : 'Não'));
      } else {
        row.push(sanitizeCsvCell(rawVal ?? ''));
      }
    }
    lines.push(row.join(';'));
  }

  return UTF8_BOM + lines.join('\r\n');
}

export function triggerFileDownload(
  filename: string,
  content: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
