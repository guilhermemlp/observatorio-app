import { describe, expect, it } from 'vitest';
import { createEmptyStore } from '../domain/validation';
import { buildCycleCsv, buildDailyEntriesCsv, sanitizeCsvCell } from './exports';

describe('exports & CSV safety', () => {
  it('neutralizes spreadsheet formula prefixes', () => {
    expect(sanitizeCsvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(sanitizeCsvCell('+cmd|calc')).toBe('"\'+cmd|calc"');
    expect(sanitizeCsvCell('-10')).toBe('"\'-10"');
    expect(sanitizeCsvCell('@test')).toBe('"\'@test"');
  });

  it('generates semicolon-separated UTF-8 BOM daily and cycle CSVs', () => {
    const store = createEmptyStore();
    store.dailyEntries['2026-12-05'] = {
      date: '2026-12-05',
      responses: {
        humor: { value: 3, details: { observacao: 'Dia calmo; sem intercorrências' } },
      },
      updatedAt: '2026-12-05T20:00:00.000Z',
    };
    store.cycleEntries['2026-12-05'] = {
      date: '2026-12-05',
      isCycleStart: true,
      bleedingIntensity: 'Moderado',
      updatedAt: '2026-12-05T20:00:00.000Z',
    };

    const dailyCsv = buildDailyEntriesCsv(store);
    expect(dailyCsv.startsWith('\uFEFFData;')).toBe(true);
    expect(dailyCsv).toContain('2026-12-05');
    expect(dailyCsv).toContain('"Dia calmo; sem intercorrências"');

    const cycleCsv = buildCycleCsv(store);
    expect(cycleCsv.startsWith('\uFEFFData;')).toBe(true);
    expect(cycleCsv).toContain('Sim');
    expect(cycleCsv).toContain('Moderado');
  });
});
