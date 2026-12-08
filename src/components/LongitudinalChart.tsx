import { ArrowUpRight } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  DIMENSIONS_BY_ID,
  getDimensionValueLabel,
  isScaleValue,
} from '../domain/dimensions';
import type { DimensionId, ISODate, ObservatorioStore } from '../domain/types';
import {
  formatDateBR,
  formatDateShortBR,
  formatWeekdayShortBR,
  listDateRangeISO,
} from '../lib/date';

interface LongitudinalChartProps {
  store: ObservatorioStore;
  activeDimensions: DimensionId[];
  startDate: ISODate;
  endDate: ISODate;
  interactive?: boolean;
  compact?: boolean;
  onOpenDateInRegistrar?: (date: ISODate) => void;
}

const DIMENSION_SERIES_STYLES: Record<
  DimensionId,
  { stroke: string; dotFill: string; dash?: string; label: string }
> = {
  humor: {
    stroke: 'var(--series-humor)',
    dotFill: 'var(--series-humor)',
    label: 'Humor',
  },
  energia: {
    stroke: 'var(--series-energia)',
    dotFill: 'var(--series-energia)',
    label: 'Energia',
  },
  sono: {
    stroke: 'var(--series-sono)',
    dotFill: 'var(--series-sono)',
    label: 'Sono',
  },
  cognicao: {
    stroke: 'var(--series-cognicao)',
    dotFill: 'var(--series-cognicao)',
    dash: '5 3',
    label: 'Cognição',
  },
  comportamento: {
    stroke: 'var(--series-comportamento)',
    dotFill: 'var(--series-comportamento)',
    dash: '2 3',
    label: 'Comportamento',
  },
  impulsividade: {
    stroke: 'var(--series-impulsividade)',
    dotFill: 'var(--series-impulsividade)',
    dash: '7 3 2 3',
    label: 'Impulsividade',
  },
  recuperacao: {
    stroke: 'var(--series-recuperacao)',
    dotFill: 'var(--series-recuperacao)',
    dash: '4 4',
    label: 'Recuperação',
  },
};

export const LongitudinalChart: React.FC<LongitudinalChartProps> = ({
  store,
  activeDimensions,
  startDate,
  endDate,
  interactive = true,
  compact = false,
  onOpenDateInRegistrar,
}) => {
  const [hiddenDims, setHiddenDims] = useState<Partial<Record<DimensionId, boolean>>>(
    {}
  );
  const [selectedDate, setSelectedDate] = useState<ISODate | null>(null);

  const dates = useMemo(
    () => listDateRangeISO(startDate, endDate),
    [startDate, endDate]
  );

  const visibleDimensions = useMemo(
    () => activeDimensions.filter((id) => !hiddenDims[id]),
    [activeDimensions, hiddenDims]
  );

  const latestDateWithData = useMemo(() => {
    for (let i = dates.length - 1; i >= 0; i -= 1) {
      const d = dates[i];
      const entry = store.dailyEntries[d];
      if (!entry) continue;
      const hasAny = visibleDimensions.some((dimId) =>
        isScaleValue(entry.responses[dimId]?.value)
      );
      if (hasAny) return d;
    }
    return dates[dates.length - 1] ?? null;
  }, [dates, store.dailyEntries, visibleDimensions]);

  const effectiveInspectedDate =
    selectedDate && dates.includes(selectedDate) ? selectedDate : latestDateWithData;

  const svgWidth = 760;
  const svgHeight = compact ? 210 : 250;
  const padLeft = 34;
  const padRight = 20;
  const padTop = 18;
  const padBottom = 30;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;

  const dateXPositions = useMemo(() => {
    const n = dates.length;
    return dates.map((d, idx) => ({
      date: d,
      x: n <= 1 ? padLeft + plotW / 2 : padLeft + (idx / (n - 1)) * plotW,
    }));
  }, [dates, plotW]);

  const colWidth = useMemo(() => {
    if (dates.length <= 1) return plotW;
    return Math.max(16, plotW / (dates.length - 1));
  }, [dates.length, plotW]);

  const seriesData = useMemo(() => {
    const n = dates.length;
    return visibleDimensions.map((dimId, seriesIdx) => {
      const offset = (seriesIdx - (visibleDimensions.length - 1) / 2) * 1.4;
      const points = dates.map((d, idx) => {
        const x = n <= 1 ? padLeft + plotW / 2 : padLeft + (idx / (n - 1)) * plotW;
        const val = store.dailyEntries[d]?.responses[dimId]?.value;
        const scaleVal = isScaleValue(val) ? val : null;
        const y =
          scaleVal !== null
            ? padTop + ((5 - scaleVal) / 4) * plotH + offset
            : null;
        return { date: d, x, y, scaleVal };
      });

      const segments: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
      for (let i = 1; i < points.length; i += 1) {
        const prev = points[i - 1];
        const curr = points[i];
        if (prev.y !== null && curr.y !== null) {
          segments.push({ x1: prev.x, y1: prev.y, x2: curr.x, y2: curr.y });
        }
      }

      return {
        dimId,
        style: DIMENSION_SERIES_STYLES[dimId],
        points,
        segments,
      };
    });
  }, [dates, visibleDimensions, store.dailyEntries, plotW, plotH]);

  const xTickIndices = useMemo(() => {
    const n = dates.length;
    if (n <= 7) return dates.map((_, i) => i);
    const step = n <= 14 ? 2 : 4;
    const indices: number[] = [];
    for (let i = 0; i < n; i += step) indices.push(i);
    if (indices[indices.length - 1] !== n - 1) indices.push(n - 1);
    return indices;
  }, [dates]);

  const inspectedItems = useMemo(() => {
    if (!effectiveInspectedDate) return [];
    const entry = store.dailyEntries[effectiveInspectedDate];
    if (!entry) return [];
    return visibleDimensions
      .map((dimId) => {
        const val = entry.responses[dimId]?.value;
        if (val === undefined) return null;
        return {
          dimId,
          title: DIMENSIONS_BY_ID[dimId].title,
          valueText: isScaleValue(val)
            ? `${val}/5 (${getDimensionValueLabel(dimId, val)})`
            : getDimensionValueLabel(dimId, val),
          color: DIMENSION_SERIES_STYLES[dimId].stroke,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [effectiveInspectedDate, store.dailyEntries, visibleDimensions]);

  const toggleDim = (dimId: DimensionId) => {
    if (!interactive) return;
    setHiddenDims((prev) => ({ ...prev, [dimId]: !prev[dimId] }));
  };

  const inspectedX = useMemo(() => {
    if (!effectiveInspectedDate) return null;
    return dateXPositions.find((item) => item.date === effectiveInspectedDate)?.x ?? null;
  }, [dateXPositions, effectiveInspectedDate]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-stone-600 dark:text-stone-400">
          Escala numérica de 1 a 5 ({formatDateBR(startDate)} – {formatDateBR(endDate)}).
          O significado varia por dimensão: alturas iguais não indicam a mesma condição nem
          uma direção comum de melhora ou piora. As linhas conectam observações sucessivas,
          mesmo quando há dias sem registro entre elas.
          {interactive ? ' Toque em uma data do gráfico para inspecionar.' : ''}
        </p>
      </div>

      {/* Legend / Interactive Metric Toggles */}
      <div className="flex flex-wrap items-center gap-2">
        {activeDimensions.map((dimId) => {
          const style = DIMENSION_SERIES_STYLES[dimId];
          const hidden = Boolean(hiddenDims[dimId]);
          const title = DIMENSIONS_BY_ID[dimId].title;
          if (!interactive) {
            return (
              <span
                key={dimId}
                className="inline-flex items-center gap-1.5 text-xs text-stone-700 dark:text-stone-300 mr-3"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 8"
                  className="w-6 h-2 shrink-0 overflow-visible"
                >
                  <line
                    x1="1"
                    y1="4"
                    x2="23"
                    y2="4"
                    stroke={style.stroke}
                    strokeWidth="3"
                    strokeDasharray={style.dash}
                    strokeLinecap="round"
                  />
                </svg>
                <span>{title}</span>
              </span>
            );
          }
          return (
            <button
              key={dimId}
              type="button"
              aria-pressed={!hidden}
              onClick={() => toggleDim(dimId)}
              className={`inline-flex items-center gap-2 min-h-[40px] sm:min-h-[36px] px-3 py-1 rounded-lg border text-xs font-medium transition-opacity whitespace-nowrap shrink-0 cursor-pointer ${
                hidden
                  ? 'border-stone-200 dark:border-stone-800 text-stone-400 dark:text-stone-500 opacity-60'
                  : 'border-stone-300 dark:border-stone-700 bg-stone-50/80 dark:bg-stone-900/50 text-stone-800 dark:text-stone-100'
              }`}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 8"
                className="w-6 h-2 shrink-0 overflow-visible"
              >
                <line
                  x1="1"
                  y1="4"
                  x2="23"
                  y2="4"
                  stroke={style.stroke}
                  strokeWidth="3"
                  strokeDasharray={style.dash}
                  strokeLinecap="round"
                />
              </svg>
              <span>{title}</span>
            </button>
          );
        })}
      </div>

      <div className="w-full overflow-x-auto print:overflow-visible">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full min-w-[520px] print:min-w-0 h-52 sm:h-60 print:h-auto select-none"
          role="img"
          aria-label="Gráfico longitudinal com múltiplas dimensões"
        >
          {/* Y-axis scale lines 1..5 */}
          {[1, 2, 3, 4, 5].map((lvl) => {
            const y = padTop + ((5 - lvl) / 4) * plotH;
            return (
              <g key={lvl}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={svgWidth - padRight}
                  y2={y}
                  className={
                    lvl === 3
                      ? 'stroke-stone-300 dark:stroke-stone-700 print:stroke-stone-400'
                      : 'stroke-stone-200/80 dark:stroke-stone-800/80 print:stroke-stone-200'
                  }
                  strokeWidth={1}
                  strokeDasharray={lvl === 3 ? '4 4' : undefined}
                />
                <text
                  x={10}
                  y={y + 4}
                  className="fill-stone-500 dark:fill-stone-400 print:fill-stone-700 text-[11px] font-mono"
                >
                  {lvl}
                </text>
              </g>
            );
          })}

          {/* Selected Date Vertical Guide (interactive mode) */}
          {interactive && inspectedX !== null && (
            <line
              x1={inspectedX}
              y1={padTop}
              x2={inspectedX}
              y2={padTop + plotH}
              className="stroke-emerald-700/50 dark:stroke-emerald-400/50"
              strokeWidth={1.5}
              strokeDasharray="3 3"
            />
          )}

          {/* X-axis date ticks */}
          {xTickIndices.map((idx) => {
            const d = dates[idx];
            const x =
              dates.length <= 1
                ? padLeft + plotW / 2
                : padLeft + (idx / (dates.length - 1)) * plotW;
            return (
              <g key={d}>
                <line
                  x1={x}
                  y1={padTop + plotH}
                  x2={x}
                  y2={padTop + plotH + 4}
                  className="stroke-stone-300 dark:stroke-stone-700 print:stroke-stone-400"
                  strokeWidth={1}
                />
                <text
                  x={x}
                  y={svgHeight - 6}
                  textAnchor="middle"
                  className="fill-stone-500 dark:fill-stone-400 print:fill-stone-700 text-[10px] font-mono"
                >
                  {formatDateShortBR(d)}
                </text>
              </g>
            );
          })}

          {/* Series Lines & Dots */}
          {seriesData.map((series) => (
            <g key={series.dimId}>
              {series.segments.map((seg, i) => (
                <line
                  key={i}
                  x1={seg.x1}
                  y1={seg.y1}
                  x2={seg.x2}
                  y2={seg.y2}
                  stroke={series.style.stroke}
                  strokeWidth={2}
                  strokeDasharray={series.style.dash}
                  strokeLinecap="round"
                />
              ))}
              {series.points.map((pt) => {
                if (pt.y === null) return null;
                const isSelectedPt = interactive && pt.date === effectiveInspectedDate;
                return (
                  <circle
                    key={pt.date}
                    cx={pt.x}
                    cy={pt.y}
                    r={isSelectedPt ? 4.8 : 3.2}
                    fill={series.style.dotFill}
                    className="stroke-white dark:stroke-[#1A1B18] print:stroke-white"
                    strokeWidth={isSelectedPt ? 1.5 : 1}
                  >
                    <title>{`${DIMENSIONS_BY_ID[series.dimId].title} (${formatDateBR(
                      pt.date
                    )}): ${pt.scaleVal}/5`}</title>
                  </circle>
                );
              })}
            </g>
          ))}

          {/* Touch-friendly invisible hit columns per date */}
          {interactive &&
            dateXPositions.map(({ date, x }) => (
              <rect
                key={`hit-${date}`}
                x={Math.max(padLeft, x - colWidth / 2)}
                y={padTop}
                width={colWidth}
                height={plotH + 14}
                fill="transparent"
                role="button"
                tabIndex={0}
                aria-label={`Inspecionar ${formatDateBR(date)} no gráfico`}
                onClick={() => setSelectedDate(date)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedDate(date);
                  }
                }}
                className="cursor-pointer focus:outline-none"
              />
            ))}
        </svg>
      </div>

      {/* Interactive Touch-Friendly Inspected Day Bar */}
      {interactive && effectiveInspectedDate && (
        <div className="rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200/80 dark:border-stone-800 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1 text-xs">
            <p className="font-semibold text-stone-900 dark:text-stone-100">
              {formatWeekdayShortBR(effectiveInspectedDate)},{' '}
              {formatDateBR(effectiveInspectedDate)}
            </p>
            {inspectedItems.length === 0 ? (
              <p className="text-stone-500 dark:text-stone-400">
                Sem valores registrados para as métricas visíveis nesta data.
              </p>
            ) : (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-stone-700 dark:text-stone-300">
                {inspectedItems.map((item) => (
                  <span key={item.dimId} className="inline-flex items-center gap-1.5">
                    <span
                      className="inline-block w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                      aria-hidden="true"
                    />
                    <span className="font-medium text-stone-900 dark:text-stone-100">
                      {item.title}:
                    </span>{' '}
                    <span className="tabular-nums">{item.valueText}</span>
                  </span>
                ))}
              </div>
            )}
          </div>

          {onOpenDateInRegistrar && (
            <button
              type="button"
              onClick={() => onOpenDateInRegistrar(effectiveInspectedDate)}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#1A1B18] text-xs font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
            >
              <span>Abrir dia</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};
