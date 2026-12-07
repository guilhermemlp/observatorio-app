import { ArrowUpRight } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  DIMENSIONS_BY_ID,
  EVENT_CATEGORY_LABELS,
  MEDICATION_STATUS_LABELS,
  getDimensionValueLabel,
  isDimensionAnswered,
} from '../domain/dimensions';
import type {
  DimensionId,
  DimensionMainValue,
  ISODate,
  ObservatorioStore,
} from '../domain/types';
import {
  diffDaysISO,
  formatDateBR,
  formatDateShortBR,
  formatWeekdayShortBR,
  listDateRangeISO,
} from '../lib/date';

interface RhythmMatrixProps {
  store: ObservatorioStore;
  activeDimensions: DimensionId[];
  selectedDimension: DimensionId;
  startDate: ISODate;
  endDate: ISODate;
  discreetMode?: boolean;
  onOpenDateInRegistrar: (date: ISODate) => void;
}

function getCellAppearance(value?: DimensionMainValue): {
  bg: string;
  text: string;
  symbol: string;
} {
  if (value === undefined) {
    return {
      bg: 'bg-transparent border border-dashed border-stone-200 dark:border-stone-700/80',
      text: 'text-stone-300 dark:text-stone-700',
      symbol: '·',
    };
  }
  switch (value) {
    case 1:
      return {
        bg: 'bg-stone-700 dark:bg-stone-400 border border-stone-800/30 dark:border-stone-300/30',
        text: 'text-white dark:text-stone-950',
        symbol: '1',
      };
    case 2:
      return {
        bg: 'bg-sky-100 dark:bg-sky-900/70 border border-sky-200 dark:border-sky-700',
        text: 'text-sky-950 dark:text-sky-100',
        symbol: '2',
      };
    case 3:
      return {
        bg: 'bg-emerald-100 dark:bg-emerald-900/70 border border-emerald-200 dark:border-emerald-700',
        text: 'text-emerald-950 dark:text-emerald-100',
        symbol: '3',
      };
    case 4:
      return {
        bg: 'bg-amber-100 dark:bg-amber-800/70 border border-amber-200 dark:border-amber-600',
        text: 'text-amber-950 dark:text-amber-50',
        symbol: '4',
      };
    case 5:
      return {
        bg: 'bg-orange-700 dark:bg-orange-500 border border-orange-800/30 dark:border-orange-400/30',
        text: 'text-white dark:text-stone-950',
        symbol: '5',
      };
    case 'varied':
      return {
        bg: 'bg-stone-200 dark:bg-stone-700 border border-stone-300 dark:border-stone-600',
        text: 'text-stone-800 dark:text-stone-100',
        symbol: '~',
      };
    case 'unable':
      return {
        bg: 'bg-stone-100 dark:bg-stone-800 border border-stone-300 dark:border-stone-700',
        text: 'text-stone-600 dark:text-stone-300',
        symbol: '?',
      };
  }
}

export const RhythmMatrix: React.FC<RhythmMatrixProps> = ({
  store,
  activeDimensions,
  selectedDimension,
  startDate,
  endDate,
  discreetMode = false,
  onOpenDateInRegistrar,
}) => {
  const dates = useMemo(
    () => listDateRangeISO(startDate, endDate),
    [startDate, endDate]
  );

  const [inspectedDate, setInspectedDate] = useState<ISODate>(endDate);
  const effectiveInspectedDate = dates.includes(inspectedDate)
    ? inspectedDate
    : endDate;

  const inspectedEntry = store.dailyEntries[effectiveInspectedDate];
  const inspectedEvents = useMemo(
    () =>
      store.events.filter(
        (ev) => Math.abs(diffDaysISO(effectiveInspectedDate, ev.date)) <= 1
      ),
    [store.events, effectiveInspectedDate]
  );
  const inspectedLogs = useMemo(
    () => store.medicationLogs.filter((l) => l.date === effectiveInspectedDate),
    [store.medicationLogs, effectiveInspectedDate]
  );
  const inspectedNotes = useMemo(
    () => store.notes.filter((n) => n.date === effectiveInspectedDate),
    [store.notes, effectiveInspectedDate]
  );
  const medicationsById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const m of store.medications) map[m.id] = m.name;
    return map;
  }, [store.medications]);

  return (
    <section className="rounded-2xl bg-white dark:bg-[#1A1B18] border border-stone-200 dark:border-stone-800 p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-stone-900 dark:text-stone-100">
            Mapa temporal de ritmo
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-stone-600 dark:text-stone-400">
            Visão por data. Toque em qualquer dia para inspecionar o contexto completo.
          </p>
        </div>
        <div className="text-[11px] text-stone-500 dark:text-stone-400 flex flex-wrap items-center gap-3 shrink-0">
          <span>1–2 abaixo</span>
          <span>3 habitual/regular</span>
          <span>4–5 acima</span>
          <span>~ variou</span>
          <span>· sem registro</span>
        </div>
      </div>

      {/* Multi-Dimension Matrix */}
      <div className="overflow-x-auto pb-1">
        <div className="min-w-[560px] space-y-1.5">
          {/* Date Header */}
          <div
            className="grid items-center gap-1"
            style={{
              gridTemplateColumns: `168px repeat(${dates.length}, minmax(18px, 1fr))`,
            }}
          >
            <div className="text-[11px] font-medium text-stone-500 dark:text-stone-400 pr-2">
              Dimensão
            </div>
            {dates.map((d, i) => {
              const showLabel =
                dates.length <= 14 || i === 0 || i === dates.length - 1 || i % 4 === 0;
              const isSelected = d === effectiveInspectedDate;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setInspectedDate(d)}
                  title={`${formatWeekdayShortBR(d)}, ${formatDateBR(d)}`}
                  className={`h-7 rounded text-[10px] font-mono-tabular flex items-center justify-center transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 font-semibold'
                      : 'text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  {showLabel || isSelected ? d.slice(8) : ''}
                </button>
              );
            })}
          </div>

          {/* Dimension Rows */}
          {activeDimensions.map((dimId) => {
            const def = DIMENSIONS_BY_ID[dimId];
            const isActiveDim = dimId === selectedDimension;
            return (
              <div
                key={dimId}
                className="grid items-center gap-1"
                style={{
                  gridTemplateColumns: `168px repeat(${dates.length}, minmax(18px, 1fr))`,
                }}
              >
                <div
                  className={`text-xs pr-2 truncate ${
                    isActiveDim
                      ? 'font-semibold text-emerald-800 dark:text-emerald-300'
                      : 'text-stone-700 dark:text-stone-300'
                  }`}
                >
                  {def.title}
                </div>
                {dates.map((d) => {
                  const res = store.dailyEntries[d]?.responses[dimId];
                  const val = res?.value;
                  const appearance = getCellAppearance(val);
                  const hasDetailsOnly =
                    val === undefined && isDimensionAnswered(res);
                  const isSelected = d === effectiveInspectedDate;

                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setInspectedDate(d)}
                      aria-label={`${def.title} em ${formatDateBR(d)}: ${
                        val !== undefined
                          ? getDimensionValueLabel(dimId, val)
                          : hasDetailsOnly
                          ? 'Apenas detalhes complementares'
                          : 'Sem registro'
                      }`}
                      className={`h-7 rounded-md text-[11px] font-mono-tabular font-medium flex items-center justify-center transition-transform cursor-pointer ${
                        hasDetailsOnly
                          ? 'bg-stone-200/70 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300'
                          : `${appearance.bg} ${appearance.text}`
                      } ${
                        isSelected
                          ? 'ring-2 ring-stone-900 dark:ring-white ring-offset-1 dark:ring-offset-[#1A1B18]'
                          : 'hover:scale-105'
                      }`}
                    >
                      {hasDetailsOnly ? '•' : appearance.symbol}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Day Context Inspector */}
      <div className="rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200/80 dark:border-stone-800 p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1.5 text-xs">
          <p className="font-semibold text-stone-900 dark:text-stone-100">
            Data inspecionada: {formatWeekdayShortBR(effectiveInspectedDate)},{' '}
            {formatDateBR(effectiveInspectedDate)}
          </p>

          {discreetMode ? (
            <p className="text-stone-500 dark:text-stone-400">
              {inspectedEntry
                ? 'Dia com registro salvo (detalhes ocultos no modo discreto).'
                : 'Sem registro diário nesta data (desconhecido).'}
            </p>
          ) : (
            <>
              {inspectedEntry ? (
                <p className="text-stone-700 dark:text-stone-300 leading-relaxed">
                  {activeDimensions
                    .map((dimId) => {
                      const res = inspectedEntry.responses[dimId];
                      if (!isDimensionAnswered(res)) return null;
                      const valLabel =
                        res?.value !== undefined
                          ? getDimensionValueLabel(dimId, res.value)
                          : 'apenas detalhes';
                      return `${DIMENSIONS_BY_ID[dimId].title}: ${valLabel}`;
                    })
                    .filter(Boolean)
                    .join(' · ') || 'Sem respostas nas dimensões visíveis.'}
                </p>
              ) : (
                <p className="text-stone-500 dark:text-stone-400">
                  Sem registro diário nesta data (desconhecido).
                </p>
              )}

              {inspectedEvents.length > 0 && (
                <p className="text-stone-600 dark:text-stone-400">
                  Acontecimentos próximos:{' '}
                  {inspectedEvents
                    .map(
                      (ev) =>
                        `${ev.title} (${EVENT_CATEGORY_LABELS[ev.category]}, ${formatDateShortBR(
                          ev.date
                        )})`
                    )
                    .join(' · ')}
                </p>
              )}

              {inspectedLogs.length > 0 && (
                <p className="text-stone-600 dark:text-stone-400">
                  Medicações na data:{' '}
                  {inspectedLogs
                    .map(
                      (l) =>
                        `${medicationsById[l.medicationId] ?? 'Medicação'} (${
                          MEDICATION_STATUS_LABELS[l.status]
                        })`
                    )
                    .join(' · ')}
                </p>
              )}

              {inspectedNotes.length > 0 && (
                <p className="text-stone-600 dark:text-stone-400">
                  {inspectedNotes.length} anotação(ões) no Caderno nesta data.
                </p>
              )}
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => onOpenDateInRegistrar(effectiveInspectedDate)}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#1A1B18] text-xs font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Abrir no Registrar</span>
          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
};
