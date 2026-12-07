import { describe, expect, it } from 'vitest';
import { computeCycleSummary } from './cycle';
import type { CycleEntry } from './types';

describe('cycle summary', () => {
  it('keeps the preceding cycle start as interval context without listing it in the period', () => {
    const entries: Record<string, CycleEntry> = {
      '2026-10-15': {
        date: '2026-10-15',
        isCycleStart: true,
        updatedAt: '2026-10-15T10:00:00.000Z',
      },
      '2026-11-12': {
        date: '2026-11-12',
        isCycleStart: true,
        updatedAt: '2026-11-12T10:00:00.000Z',
      },
    };

    const summary = computeCycleSummary(entries, '2026-11-01', '2026-11-30');
    expect(summary.totalEntries).toBe(1);
    expect(summary.startDates).toEqual(['2026-11-12']);
    expect(summary.intervalsDays).toEqual([
      { from: '2026-10-15', to: '2026-11-12', days: 28 },
    ]);
  });

  it('does not duplicate the same bleeding interval when repeated across entries', () => {
    const entries: Record<string, CycleEntry> = {
      '2026-11-01': {
        date: '2026-11-01',
        isCycleStart: true,
        cycleStartDate: '2026-11-01',
        bleedingEndDate: '2026-11-05',
        updatedAt: '2026-11-01T10:00:00.000Z',
      },
      '2026-11-03': {
        date: '2026-11-03',
        cycleStartDate: '2026-11-01',
        bleedingEndDate: '2026-11-05',
        updatedAt: '2026-11-03T10:00:00.000Z',
      },
    };

    const summary = computeCycleSummary(entries);
    expect(summary.bleedingDurations).toHaveLength(1);
    expect(summary.bleedingDurations[0]).toEqual({
      start: '2026-11-01',
      end: '2026-11-05',
      days: 5,
    });
  });
});
