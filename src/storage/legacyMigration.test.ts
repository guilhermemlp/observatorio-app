import { describe, expect, it } from 'vitest';
import { createEmptyStore } from '../domain/validation';
import { summarizeLegacyStore } from './database';

describe('legacy migration summary', () => {
  it('summarizes the dates and record categories without changing the source data', () => {
    const store = createEmptyStore();

    for (let day = 1; day <= 23; day += 1) {
      const date = `2026-11-${String(day).padStart(2, '0')}`;
      store.dailyEntries[date] = {
        date,
        responses: { humor: { value: 3 } },
        updatedAt: `${date}T12:00:00.000Z`,
      };
    }

    store.cycleEntries['2026-10-30'] = {
      date: '2026-10-30',
      cycleMood: 'Estável',
      updatedAt: '2026-10-30T12:00:00.000Z',
    };

    const summary = summarizeLegacyStore(store);

    expect(summary.dailyEntriesCount).toBe(23);
    expect(summary.cycleEntriesCount).toBe(1);
    expect(summary.firstDate).toBe('2026-10-30');
    expect(summary.lastDate).toBe('2026-11-23');
    expect(Object.keys(store.dailyEntries)).toHaveLength(23);
  });

  it('returns a complete zero summary for an empty legacy store', () => {
    expect(summarizeLegacyStore(createEmptyStore())).toEqual({
      dailyEntriesCount: 0,
      notesCount: 0,
      eventsCount: 0,
      medicationsCount: 0,
      medicationLogsCount: 0,
      medicationChangesCount: 0,
      cycleEntriesCount: 0,
      firstDate: undefined,
      lastDate: undefined,
    });
  });
});
