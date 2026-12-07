import { describe, expect, it } from 'vitest';
import { computeCycleSummary } from './cycle';
import type { CycleEntry } from './types';

describe('cycle summary', () => {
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
