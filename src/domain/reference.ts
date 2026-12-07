import {
  addDaysISO,
  diffDaysISO,
  getTodayISO,
  listDateRangeISO,
} from '../lib/date';
import {
  ALL_DIMENSION_IDS,
  DEFAULT_DIMENSION_IDS,
  DIMENSIONS_BY_ID,
  hasAnyDailyAnswer,
  isDimensionAnswered,
  isScaleValue,
} from './dimensions';
import type {
  DailyEntry,
  DimensionId,
  DimensionMainValue,
  EventEntry,
  ExtraScaleOption,
  ISODate,
  MedicationChange,
  ObservatorioStore,
  PinnedReferenceVersion,
  ScaleValue,
} from './types';

const SCALE_VALUES: ScaleValue[] = [1, 2, 3, 4, 5];

export interface PeriodCoverage {
  periodDays: 7 | 14 | 28;
  startDate: ISODate;
  endDate: ISODate;
  daysWithEntry: number;
  daysWithoutEntry: number;
  daysWithAllFiveDefault: number;
  dimensionCounts: Record<DimensionId, { count: number; percentOfPeriod: number }>;
}

export function computePeriodCoverage(
  dailyEntries: Record<ISODate, DailyEntry>,
  periodDays: 7 | 14 | 28,
  endDate: ISODate = getTodayISO()
): PeriodCoverage {
  const startDate = addDaysISO(endDate, -(periodDays - 1));
  const dates = listDateRangeISO(startDate, endDate);

  let daysWithEntry = 0;
  let daysWithAllFiveDefault = 0;
  const rawCounts = ALL_DIMENSION_IDS.reduce((acc, id) => {
    acc[id] = 0;
    return acc;
  }, {} as Record<DimensionId, number>);

  for (const date of dates) {
    const entry = dailyEntries[date];
    if (entry && hasAnyDailyAnswer(entry)) {
      daysWithEntry += 1;
      const allFive = DEFAULT_DIMENSION_IDS.every((dimId) =>
        isDimensionAnswered(entry.responses[dimId])
      );
      if (allFive) daysWithAllFiveDefault += 1;

      for (const dimId of ALL_DIMENSION_IDS) {
        if (isDimensionAnswered(entry.responses[dimId])) {
          rawCounts[dimId] += 1;
        }
      }
    }
  }

  const dimensionCounts = ALL_DIMENSION_IDS.reduce((acc, id) => {
    acc[id] = {
      count: rawCounts[id],
      percentOfPeriod: Math.round((rawCounts[id] / periodDays) * 1000) / 10,
    };
    return acc;
  }, {} as Record<DimensionId, { count: number; percentOfPeriod: number }>);

  return {
    periodDays,
    startDate,
    endDate,
    daysWithEntry,
    daysWithoutEntry: periodDays - daysWithEntry,
    daysWithAllFiveDefault,
    dimensionCounts,
  };
}

export interface DimensionDistribution {
  dimensionId: DimensionId;
  answeredDays: number;
  scaleTotal: number;
  scaleCounts: Record<ScaleValue, number>;
  scalePercentages: Record<ScaleValue, number>;
  extraCounts: Record<ExtraScaleOption, number>;
  detailsOnlyCount: number;
}

export function computeDimensionDistribution(
  dailyEntries: Record<ISODate, DailyEntry>,
  dimensionId: DimensionId,
  startDate: ISODate,
  endDate: ISODate
): DimensionDistribution {
  const dates = listDateRangeISO(startDate, endDate);
  const scaleCounts: Record<ScaleValue, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const extraCounts: Record<ExtraScaleOption, number> = { varied: 0, unable: 0 };
  let answeredDays = 0;
  let scaleTotal = 0;
  let detailsOnlyCount = 0;

  for (const date of dates) {
    const res = dailyEntries[date]?.responses[dimensionId];
    if (!isDimensionAnswered(res)) continue;
    answeredDays += 1;
    if (res?.value !== undefined) {
      if (isScaleValue(res.value)) {
        scaleCounts[res.value] += 1;
        scaleTotal += 1;
      } else if (res.value === 'varied' || res.value === 'unable') {
        extraCounts[res.value] += 1;
      }
    } else {
      detailsOnlyCount += 1;
    }
  }

  const scalePercentages: Record<ScaleValue, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  if (scaleTotal > 0) {
    for (const val of SCALE_VALUES) {
      scalePercentages[val] = Math.round((scaleCounts[val] / scaleTotal) * 1000) / 10;
    }
  }

  return {
    dimensionId,
    answeredDays,
    scaleTotal,
    scaleCounts,
    scalePercentages,
    extraCounts,
    detailsOnlyCount,
  };
}

function summarizeScaleWindow(
  observations: Array<{ date: ISODate; value: ScaleValue }>
): {
  distribution: Record<ScaleValue, number>;
  percentages: Record<ScaleValue, number>;
  predominantValue: ScaleValue | null;
} {
  const distribution: Record<ScaleValue, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const obs of observations) {
    distribution[obs.value] += 1;
  }
  const total = observations.length;
  const percentages: Record<ScaleValue, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let maxCount = 0;
  let topValues: ScaleValue[] = [];

  for (const val of SCALE_VALUES) {
    percentages[val] = total > 0 ? Math.round((distribution[val] / total) * 1000) / 10 : 0;
    if (distribution[val] > maxCount) {
      maxCount = distribution[val];
      topValues = [val];
    } else if (distribution[val] === maxCount && maxCount > 0) {
      topValues.push(val);
    }
  }

  return {
    distribution,
    percentages,
    predominantValue: topValues.length === 1 ? topValues[0] : null,
  };
}

export function getSortedScaleObservations(
  dailyEntries: Record<ISODate, DailyEntry>,
  dimensionId: DimensionId
): Array<{ date: ISODate; value: ScaleValue }> {
  return Object.values(dailyEntries)
    .filter((e) => isScaleValue(e.responses[dimensionId]?.value))
    .map((e) => ({
      date: e.date,
      value: e.responses[dimensionId]!.value as ScaleValue,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export interface CalculatedReferenceCandidate {
  dimensionId: DimensionId;
  windowStart: ISODate;
  windowEnd: ISODate;
  totalObservations: number;
  distribution: Record<ScaleValue, number>;
  percentages: Record<ScaleValue, number>;
  predominantValue: ScaleValue | null;
}

export interface ReferenceStatus {
  dimensionId: DimensionId;
  activeReference: CalculatedReferenceCandidate | PinnedReferenceVersion | null;
  isPinned: boolean;
  pinnedVersions: PinnedReferenceVersion[];
  latestPinned: PinnedReferenceVersion | null;
  recalibrationCandidate: CalculatedReferenceCandidate | null;
  totalValidObservations: number;
  neededForReference: number;
}

export function findReferenceWindowFromObservations(
  dimensionId: DimensionId,
  observations: Array<{ date: ISODate; value: ScaleValue }>,
  minStartDate?: ISODate,
  preferLatest = false
): CalculatedReferenceCandidate | null {
  const filtered = minStartDate
    ? observations.filter((o) => o.date >= minStartDate)
    : observations;

  if (filtered.length < 14) return null;

  const candidates: CalculatedReferenceCandidate[] = [];
  for (let i = 0; i < filtered.length; i += 1) {
    const windowStart = filtered[i].date;
    const windowEnd = addDaysISO(windowStart, 27);
    const inWindow = filtered.filter((o) => o.date >= windowStart && o.date <= windowEnd);
    if (inWindow.length >= 14) {
      const summary = summarizeScaleWindow(inWindow);
      candidates.push({
        dimensionId,
        windowStart,
        windowEnd,
        totalObservations: inWindow.length,
        ...summary,
      });
      if (!preferLatest) {
        return candidates[0];
      }
    }
  }

  return candidates.length > 0 ? candidates[candidates.length - 1] : null;
}

function countBest28DayWindow(
  observations: Array<{ date: ISODate; value: ScaleValue }>
): number {
  let left = 0;
  let best = 0;

  for (let right = 0; right < observations.length; right += 1) {
    while (
      left <= right &&
      diffDaysISO(observations[left].date, observations[right].date) > 27
    ) {
      left += 1;
    }
    best = Math.max(best, right - left + 1);
  }

  return best;
}

export function getReferenceStatus(
  store: ObservatorioStore,
  dimensionId: DimensionId
): ReferenceStatus {
  const observations = getSortedScaleObservations(store.dailyEntries, dimensionId);
  const pinnedVersions = [...(store.pinnedReferences[dimensionId] ?? [])].sort(
    (a, b) => a.version - b.version
  );
  const latestPinned =
    pinnedVersions.length > 0 ? pinnedVersions[pinnedVersions.length - 1] : null;

  if (latestPinned) {
    const afterEnd = addDaysISO(latestPinned.windowEnd, 1);
    const recalibrationCandidate = findReferenceWindowFromObservations(
      dimensionId,
      observations,
      afterEnd,
      true
    );
    return {
      dimensionId,
      activeReference: latestPinned,
      isPinned: true,
      pinnedVersions,
      latestPinned,
      recalibrationCandidate,
      totalValidObservations: observations.length,
      neededForReference: 0,
    };
  }

  const candidate = findReferenceWindowFromObservations(dimensionId, observations);
  const bestWindowCount = countBest28DayWindow(observations);
  return {
    dimensionId,
    activeReference: candidate,
    isPinned: false,
    pinnedVersions: [],
    latestPinned: null,
    recalibrationCandidate: null,
    totalValidObservations: observations.length,
    neededForReference: candidate ? 0 : Math.max(0, 14 - bestWindowCount),
  };
}

export interface PosteriorComparison {
  dimensionId: DimensionId;
  referenceStart: ISODate;
  referenceEnd: ISODate;
  posteriorStart: ISODate;
  posteriorEnd: ISODate;
  posteriorCount: number;
  posteriorCalendarDays: number;
  posteriorCoveragePct: number;
  gaps: { min: number; max: number; median: number } | null;
  rows: Array<{
    value: ScaleValue;
    label: string;
    referenceCount: number;
    referencePct: number;
    posteriorCount: number;
    posteriorPct: number;
    diffPercentagePoints: number;
  }>;
}

export function compareWithReference(
  dailyEntries: Record<ISODate, DailyEntry>,
  reference: CalculatedReferenceCandidate | PinnedReferenceVersion,
  endDate: ISODate = getTodayISO()
): PosteriorComparison | null {
  const posteriorStart = addDaysISO(reference.windowEnd, 1);
  if (posteriorStart > endDate) return null;

  const observations = getSortedScaleObservations(dailyEntries, reference.dimensionId).filter(
    (o) => o.date >= posteriorStart && o.date <= endDate
  );

  if (observations.length < 5) return null;

  const posteriorSummary = summarizeScaleWindow(observations);
  const posteriorCalendarDays = Math.max(1, diffDaysISO(posteriorStart, endDate) + 1);
  const posteriorCoveragePct =
    Math.round((observations.length / posteriorCalendarDays) * 1000) / 10;

  const gapValues: number[] = [];
  for (let i = 1; i < observations.length; i += 1) {
    gapValues.push(diffDaysISO(observations[i - 1].date, observations[i].date));
  }
  let gaps: { min: number; max: number; median: number } | null = null;
  if (gapValues.length > 0) {
    const sorted = [...gapValues].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    const median =
      sorted.length % 2 === 0
        ? Math.round(((sorted[mid - 1] + sorted[mid]) / 2) * 10) / 10
        : sorted[mid];
    gaps = {
      min: sorted[0],
      max: sorted[sorted.length - 1],
      median,
    };
  }

  const def = DIMENSIONS_BY_ID[reference.dimensionId];
  const rows = SCALE_VALUES.map((val) => {
    const refPct = reference.percentages[val] ?? 0;
    const postPct = posteriorSummary.percentages[val] ?? 0;
    return {
      value: val,
      label: def.scaleOptions.find((o) => o.value === val)?.label ?? String(val),
      referenceCount: reference.distribution[val] ?? 0,
      referencePct: refPct,
      posteriorCount: posteriorSummary.distribution[val] ?? 0,
      posteriorPct: postPct,
      diffPercentagePoints: Math.round((postPct - refPct) * 10) / 10,
    };
  });

  return {
    dimensionId: reference.dimensionId,
    referenceStart: reference.windowStart,
    referenceEnd: reference.windowEnd,
    posteriorStart,
    posteriorEnd: endDate,
    posteriorCount: observations.length,
    posteriorCalendarDays,
    posteriorCoveragePct,
    gaps,
    rows,
  };
}

export interface ReviewSuggestion {
  dimensionId: DimensionId;
  windows: Array<{
    startDate: ISODate;
    endDate: ISODate;
    count: number;
    predominantValue: ScaleValue;
    totalVariationDistance: number;
  }>;
}

export function checkReferenceReviewSuggestion(
  dailyEntries: Record<ISODate, DailyEntry>,
  reference: CalculatedReferenceCandidate | PinnedReferenceVersion,
  today: ISODate = getTodayISO()
): ReviewSuggestion | null {
  if (reference.predominantValue === null) return null;

  const observations = getSortedScaleObservations(dailyEntries, reference.dimensionId);
  let cursorStart = addDaysISO(reference.windowEnd, 1);

  const qualifyingStreak: ReviewSuggestion['windows'] = [];

  while (addDaysISO(cursorStart, 27) <= today) {
    const cursorEnd = addDaysISO(cursorStart, 27);
    const inWindow = observations.filter(
      (o) => o.date >= cursorStart && o.date <= cursorEnd
    );

    if (inWindow.length >= 8) {
      const summary = summarizeScaleWindow(inWindow);
      let l1 = 0;
      for (const val of SCALE_VALUES) {
        l1 += Math.abs((summary.percentages[val] - reference.percentages[val]) / 100);
      }
      const tvDistance = Math.round((l1 / 2) * 1000) / 1000;

      if (
        summary.predominantValue !== null &&
        summary.predominantValue !== reference.predominantValue &&
        tvDistance >= 0.25
      ) {
        qualifyingStreak.push({
          startDate: cursorStart,
          endDate: cursorEnd,
          count: inWindow.length,
          predominantValue: summary.predominantValue,
          totalVariationDistance: tvDistance,
        });
        if (qualifyingStreak.length >= 2) {
          return {
            dimensionId: reference.dimensionId,
            windows: qualifyingStreak.slice(-2),
          };
        }
      } else {
        qualifyingStreak.length = 0;
      }
    } else {
      qualifyingStreak.length = 0;
    }

    cursorStart = addDaysISO(cursorEnd, 1);
  }

  return null;
}

export interface SustainedSequence {
  dimensionId: DimensionId;
  value: DimensionMainValue;
  startDate: ISODate;
  endDate: ISODate;
  observationCount: number;
  calendarSpanDays: number;
  maxGapDays: number;
}

export function findSustainedSequences(
  dailyEntries: Record<ISODate, DailyEntry>,
  dimensionId: DimensionId,
  startDate?: ISODate,
  endDate?: ISODate
): SustainedSequence[] {
  const entries = Object.values(dailyEntries)
    .filter((e) => {
      if (startDate && e.date < startDate) return false;
      if (endDate && e.date > endDate) return false;
      return isScaleValue(e.responses[dimensionId]?.value);
    })
    .map((e) => ({
      date: e.date,
      value: e.responses[dimensionId]!.value as ScaleValue,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  if (entries.length < 3) return [];

  const sequences: SustainedSequence[] = [];
  let runStartIdx = 0;
  let runMaxGap = 0;

  const flushRun = (endIdx: number) => {
    const count = endIdx - runStartIdx + 1;
    const first = entries[runStartIdx];
    const last = entries[endIdx];
    const calendarSpanDays = diffDaysISO(first.date, last.date) + 1;
    if (count >= 3 && calendarSpanDays >= 4) {
      sequences.push({
        dimensionId,
        value: first.value,
        startDate: first.date,
        endDate: last.date,
        observationCount: count,
        calendarSpanDays,
        maxGapDays: runMaxGap,
      });
    }
  };

  for (let i = 1; i < entries.length; i += 1) {
    const prev = entries[i - 1];
    const curr = entries[i];
    const gap = diffDaysISO(prev.date, curr.date);

    if (curr.value === prev.value && gap <= 7) {
      if (gap > runMaxGap) runMaxGap = gap;
    } else {
      flushRun(i - 1);
      runStartIdx = i;
      runMaxGap = 0;
    }
  }
  flushRun(entries.length - 1);

  return sequences;
}

export interface JointCombination {
  dimA: DimensionId;
  valA: DimensionMainValue;
  dimB: DimensionId;
  valB: DimensionMainValue;
  dates: ISODate[];
}

export interface NearbyContextDay {
  date: ISODate;
  answeredDimensions: Array<{ dimensionId: DimensionId; value?: DimensionMainValue }>;
  nearbyEvents: Array<EventEntry & { offsetDays: number }>;
  sameDayMedChanges: MedicationChange[];
}

export function findJointCombinations(
  dailyEntries: Record<ISODate, DailyEntry>,
  activeDimensions: DimensionId[],
  startDate: ISODate,
  endDate: ISODate
): JointCombination[] {
  const dates = listDateRangeISO(startDate, endDate);
  const pairMap = new Map<string, JointCombination>();

  for (const date of dates) {
    const entry = dailyEntries[date];
    if (!entry) continue;

    const answered = activeDimensions
      .map((dimId) => ({
        dimId,
        value: entry.responses[dimId]?.value,
      }))
      .filter((item): item is { dimId: DimensionId; value: DimensionMainValue } =>
        item.value !== undefined && item.value !== 'unable'
      );

    for (let i = 0; i < answered.length; i += 1) {
      for (let j = i + 1; j < answered.length; j += 1) {
        const a = answered[i];
        const b = answered[j];
        const key = `${a.dimId}:${a.value}|${b.dimId}:${b.value}`;
        const existing = pairMap.get(key);
        if (existing) {
          existing.dates.push(date);
        } else {
          pairMap.set(key, {
            dimA: a.dimId,
            valA: a.value,
            dimB: b.dimId,
            valB: b.value,
            dates: [date],
          });
        }
      }
    }
  }

  return Array.from(pairMap.values())
    .filter((combo) => combo.dates.length >= 3)
    .sort((a, b) => b.dates.length - a.dates.length);
}

export function findNearbyContextDays(
  store: ObservatorioStore,
  activeDimensions: DimensionId[],
  startDate: ISODate,
  endDate: ISODate
): NearbyContextDay[] {
  const dates = listDateRangeISO(startDate, endDate).reverse();
  const days: NearbyContextDay[] = [];

  for (const date of dates) {
    const entry = store.dailyEntries[date];
    const answeredDimensions = entry
      ? activeDimensions
          .filter((dimId) => isDimensionAnswered(entry.responses[dimId]))
          .map((dimId) => ({
            dimensionId: dimId,
            value: entry.responses[dimId]?.value,
          }))
      : [];

    const nearbyEvents = store.events
      .map((ev) => ({
        ...ev,
        offsetDays: diffDaysISO(date, ev.date),
      }))
      .filter((ev) => Math.abs(ev.offsetDays) <= 1)
      .sort((a, b) => Math.abs(a.offsetDays) - Math.abs(b.offsetDays));

    const sameDayMedChanges = store.medicationChanges.filter((chg) => chg.date === date);

    if (
      answeredDimensions.length > 0 &&
      (nearbyEvents.length > 0 || sameDayMedChanges.length > 0)
    ) {
      days.push({
        date,
        answeredDimensions,
        nearbyEvents,
        sameDayMedChanges,
      });
    }
  }

  return days;
}
