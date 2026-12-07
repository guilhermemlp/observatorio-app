import { describe, expect, it } from 'vitest';
import { addDaysISO } from '../lib/date';
import {
  checkReferenceReviewSuggestion,
  compareWithReference,
  computeDimensionDistribution,
  computePeriodCoverage,
  findSustainedSequences,
  getReferenceStatus,
} from './reference';
import type { DailyEntry, ObservatorioStore, ScaleValue } from './types';
import { createEmptyStore } from './validation';

function makeDailyEntries(
  pairs: Array<[string, ScaleValue | 'varied' | 'unable']>
): Record<string, DailyEntry> {
  const result: Record<string, DailyEntry> = {};
  for (const [date, value] of pairs) {
    result[date] = {
      date,
      responses: {
        humor: { value },
      },
      updatedAt: `${date}T12:00:00.000Z`,
    };
  }
  return result;
}

describe('reference & descriptive engine', () => {
  it('excludes unanswered days from dimension distribution denominator', () => {
    const entries = makeDailyEntries([
      ['2026-11-01', 3],
      ['2026-11-02', 3],
      ['2026-11-03', 4],
      ['2026-11-04', 'varied'],
    ]);
    const cov = computePeriodCoverage(entries, 7, '2026-11-07');
    expect(cov.daysWithEntry).toBe(4);
    expect(cov.daysWithoutEntry).toBe(3);

    const dist = computeDimensionDistribution(entries, 'humor', '2026-11-01', '2026-11-07');
    expect(dist.answeredDays).toBe(4);
    expect(dist.scaleTotal).toBe(3);
    expect(dist.extraCounts.varied).toBe(1);
    expect(dist.scalePercentages[3]).toBeCloseTo(66.7, 1);
    expect(dist.scalePercentages[4]).toBeCloseTo(33.3, 1);
  });

  it('requires at least 14 valid observations in a 28-day window for individual reference', () => {
    const store: ObservatorioStore = createEmptyStore();
    const pairs: Array<[string, ScaleValue]> = [];
    for (let i = 0; i < 13; i += 1) {
      pairs.push([addDaysISO('2026-09-01', i), 3]);
    }
    store.dailyEntries = makeDailyEntries(pairs);
    let status = getReferenceStatus(store, 'humor');
    expect(status.activeReference).toBeNull();
    expect(status.neededForReference).toBe(1);

    // 14th observation completes the 28-day window
    store.dailyEntries['2026-09-20'] = {
      date: '2026-09-20',
      responses: { humor: { value: 3 } },
      updatedAt: '2026-09-20T12:00:00.000Z',
    };
    status = getReferenceStatus(store, 'humor');
    expect(status.activeReference).not.toBeNull();
    expect(status.activeReference?.totalObservations).toBe(14);
    expect(status.activeReference?.predominantValue).toBe(3);
  });

  it('does not treat observations scattered across many weeks as a complete 28-day reference', () => {
    const store = createEmptyStore();
    const pairs: Array<[string, ScaleValue]> = [];
    for (let i = 0; i < 14; i += 1) {
      pairs.push([addDaysISO('2026-09-01', i * 5), 3]);
    }
    store.dailyEntries = makeDailyEntries(pairs);

    const status = getReferenceStatus(store, 'humor');
    expect(status.totalValidObservations).toBe(14);
    expect(status.activeReference).toBeNull();
    expect(status.neededForReference).toBe(8);
  });

  it('does not classify repeated varied/unable responses as sustained states', () => {
    const variedEntries = makeDailyEntries([
      ['2026-11-01', 'varied'],
      ['2026-11-02', 'varied'],
      ['2026-11-04', 'varied'],
    ]);
    const unableEntries = makeDailyEntries([
      ['2026-11-01', 'unable'],
      ['2026-11-02', 'unable'],
      ['2026-11-04', 'unable'],
    ]);

    expect(findSustainedSequences(variedEntries, 'humor')).toHaveLength(0);
    expect(findSustainedSequences(unableEntries, 'humor')).toHaveLength(0);
  });

  it('requires at least 5 posterior observations for comparison and detects 2-window review suggestion', () => {
    const store = createEmptyStore();
    const pairs: Array<[string, ScaleValue]> = [];
    // Reference window: 2026-08-01 .. 2026-08-28 with 14 entries of value 3
    for (let i = 0; i < 14; i += 1) {
      pairs.push([addDaysISO('2026-08-01', i * 2), 3]);
    }
    // Window 1 after ref: 2026-08-29 .. 2026-09-25 with 8 entries of value 2
    for (let i = 0; i < 8; i += 1) {
      pairs.push([addDaysISO('2026-08-29', i * 3), 2]);
    }
    // Window 2 after ref: 2026-09-26 .. 2026-10-23 with 8 entries of value 2
    for (let i = 0; i < 8; i += 1) {
      pairs.push([addDaysISO('2026-09-26', i * 3), 2]);
    }
    store.dailyEntries = makeDailyEntries(pairs);
    const status = getReferenceStatus(store, 'humor');
    expect(status.activeReference).not.toBeNull();

    const comp = compareWithReference(
      store.dailyEntries,
      status.activeReference!,
      '2026-10-23'
    );
    expect(comp).not.toBeNull();
    expect(comp?.posteriorCount).toBe(16);

    const suggestion = checkReferenceReviewSuggestion(
      store.dailyEntries,
      status.activeReference!,
      '2026-10-25'
    );
    expect(suggestion).not.toBeNull();
    expect(suggestion?.windows).toHaveLength(2);
  });

  it('only flags sustained sequences with >=3 identical observations over >=4 days and gaps <=7d', () => {
    // Valid sequence: day 1, day 2, day 4 (span = 4 days, count = 3, max gap = 2d)
    const validEntries = makeDailyEntries([
      ['2026-11-01', 2],
      ['2026-11-02', 2],
      ['2026-11-04', 2],
    ]);
    const validSeqs = findSustainedSequences(validEntries, 'humor');
    expect(validSeqs).toHaveLength(1);
    expect(validSeqs[0].calendarSpanDays).toBe(4);

    // Invalid due to gap > 7 days
    const gappedEntries = makeDailyEntries([
      ['2026-11-01', 2],
      ['2026-11-10', 2],
      ['2026-11-12', 2],
    ]);
    expect(findSustainedSequences(gappedEntries, 'humor')).toHaveLength(0);

    // Invalid due to span < 4 days (3 consecutive days = 3 calendar days)
    const shortSpan = makeDailyEntries([
      ['2026-11-01', 2],
      ['2026-11-02', 2],
      ['2026-11-03', 2],
    ]);
    expect(findSustainedSequences(shortSpan, 'humor')).toHaveLength(0);
  });
});
