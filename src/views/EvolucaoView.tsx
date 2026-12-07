import { ArrowUpRight, Eye, EyeOff, FileText, Lock, RefreshCw } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { ConsultationSummaryModal } from '../components/ConsultationSummaryModal';
import { LongitudinalChart } from '../components/LongitudinalChart';
import { RhythmMatrix } from '../components/RhythmMatrix';
import {
  ALL_DIMENSION_IDS,
  DEFAULT_DIMENSION_IDS,
  DIMENSIONS_BY_ID,
  EVENT_CATEGORY_LABELS,
  getDimensionValueLabel,
  isScaleValue,
} from '../domain/dimensions';
import {
  checkReferenceReviewSuggestion,
  compareWithReference,
  computeDimensionDistribution,
  computePeriodCoverage,
  findJointCombinations,
  findNearbyContextDays,
  findSustainedSequences,
  getReferenceStatus,
} from '../domain/reference';
import type {
  DimensionId,
  ISODate,
  ObservatorioStore,
  OptionalModulesConfig,
} from '../domain/types';
import {
  formatDateBR,
  formatDateShortBR,
  getTodayISO,
  listDateRangeISO,
} from '../lib/date';

interface EvolucaoViewProps {
  store: ObservatorioStore;
  modules: OptionalModulesConfig;
  discreetMode?: boolean;
  onPinReference: (dimensionId: DimensionId) => Promise<boolean>;
  onOpenDateInRegistrar: (date: ISODate) => void;
}

const PERIOD_OPTIONS: Array<7 | 14 | 28> = [7, 14, 28];

export const EvolucaoView: React.FC<EvolucaoViewProps> = ({
  store,
  modules,
  discreetMode = false,
  onPinReference,
  onOpenDateInRegistrar,
}) => {
  const today = getTodayISO();
  const [periodDays, setPeriodDays] = useState<7 | 14 | 28>(28);
  const [selectedDimension, setSelectedDimension] = useState<DimensionId>('humor');
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [revealSensitive, setRevealSensitive] = useState(false);
  const hideSensitive = discreetMode && !revealSensitive;

  useEffect(() => {
    if (!discreetMode) {
      setRevealSensitive(false);
    }
  }, [discreetMode]);

  const availableDimensions = useMemo(() => {
    const hasHistoricalData = (dimId: DimensionId) =>
      Object.values(store.dailyEntries).some(
        (entry) => entry.responses[dimId] !== undefined
      );

    return ALL_DIMENSION_IDS.filter((id) => {
      if (DEFAULT_DIMENSION_IDS.includes(id as (typeof DEFAULT_DIMENSION_IDS)[number])) {
        return true;
      }
      if (id === 'impulsividade') {
        return modules.impulsivity || hasHistoricalData(id);
      }
      if (id === 'recuperacao') {
        return modules.recovery || hasHistoricalData(id);
      }
      return false;
    });
  }, [modules.impulsivity, modules.recovery, store.dailyEntries]);

  const activeDimId = availableDimensions.includes(selectedDimension)
    ? selectedDimension
    : 'humor';
  const activeDimDef = DIMENSIONS_BY_ID[activeDimId];

  const coverage = useMemo(
    () => computePeriodCoverage(store.dailyEntries, periodDays, today),
    [store.dailyEntries, periodDays, today]
  );

  const distribution = useMemo(
    () =>
      computeDimensionDistribution(
        store.dailyEntries,
        activeDimId,
        coverage.startDate,
        coverage.endDate
      ),
    [store.dailyEntries, activeDimId, coverage.startDate, coverage.endDate]
  );

  const timelineDates = useMemo(
    () => listDateRangeISO(coverage.startDate, coverage.endDate).reverse(),
    [coverage.startDate, coverage.endDate]
  );

  const refStatus = useMemo(
    () => getReferenceStatus(store, activeDimId),
    [store, activeDimId]
  );

  const posteriorComparison = useMemo(() => {
    if (!refStatus.activeReference) return null;
    return compareWithReference(store.dailyEntries, refStatus.activeReference, today);
  }, [store.dailyEntries, refStatus.activeReference, today]);

  const reviewSuggestion = useMemo(() => {
    if (!refStatus.activeReference) return null;
    return checkReferenceReviewSuggestion(
      store.dailyEntries,
      refStatus.activeReference,
      today
    );
  }, [store.dailyEntries, refStatus.activeReference, today]);

  const sequences = useMemo(
    () =>
      findSustainedSequences(
        store.dailyEntries,
        activeDimId,
        coverage.startDate,
        coverage.endDate
      ),
    [store.dailyEntries, activeDimId, coverage.startDate, coverage.endDate]
  );

  const jointCombinations = useMemo(
    () =>
      findJointCombinations(
        store.dailyEntries,
        availableDimensions,
        coverage.startDate,
        coverage.endDate
      ),
    [store.dailyEntries, availableDimensions, coverage.startDate, coverage.endDate]
  );

  const nearbyContextDays = useMemo(
    () =>
      findNearbyContextDays(
        store,
        availableDimensions,
        coverage.startDate,
        coverage.endDate
      ),
    [store, availableDimensions, coverage.startDate, coverage.endDate]
  );

  const medicationsById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const m of store.medications) {
      map[m.id] = m.name;
    }
    return map;
  }, [store.medications]);

  return (
    <div className="space-y-8">
      {discreetMode && (
        <div className="rounded-xl bg-[#F2EFE8] dark:bg-[#1E201C] border border-stone-200 dark:border-stone-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <p className="text-stone-700 dark:text-stone-300 flex items-center gap-2">
            <EyeOff className="w-4 h-4 text-stone-500 shrink-0" aria-hidden="true" />
            <span>
              {hideSensitive
                ? 'Modo discreto ativo: detalhes textuais, acontecimentos e medicações ocultos.'
                : 'Detalhes sensíveis visíveis temporariamente nesta tela.'}
            </span>
          </p>
          <button
            type="button"
            onClick={() => setRevealSensitive((v) => !v)}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#1A1B18] text-stone-800 dark:text-stone-100 font-medium hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
          >
            {hideSensitive ? (
              <>
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Revelar nesta tela</span>
              </>
            ) : (
              <>
                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ocultar novamente</span>
              </>
            )}
          </button>
        </div>
      )}

      <div className={summaryOpen ? 'space-y-8 print:hidden' : 'space-y-8'}>
        {/* Header, Period Filter & Consultation Summary Trigger */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-stone-900 dark:text-stone-50">
              Evolução
            </h1>
            <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
              Leituras descritivas do que foi efetivamente registrado. Dias sem resposta
              não entram nas distribuições.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 self-start md:self-auto">
            <div
              role="group"
              aria-label="Selecionar período de análise"
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-stone-200/70 dark:bg-stone-800/80"
            >
              {PERIOD_OPTIONS.map((days) => {
                const active = periodDays === days;
                return (
                  <button
                    key={days}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPeriodDays(days)}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-sm font-medium tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white text-stone-900 dark:bg-[#1A1B18] dark:text-stone-50 shadow-xs'
                        : 'text-stone-600 hover:text-stone-900 dark:text-stone-300 dark:hover:text-white'
                    }`}
                  >
                    {days} dias
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setSummaryOpen(true)}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#1A1B18] text-sm font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileText className="w-4 h-4" aria-hidden="true" />
              <span>Resumo para consulta</span>
            </button>
          </div>
        </div>

        {/* Period Coverage */}
        <section className="rounded-2xl bg-white dark:bg-[#1A1B18] border border-stone-200 dark:border-stone-800 p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
              Cobertura da amostra ({formatDateBR(coverage.startDate)} –{' '}
              {formatDateBR(coverage.endDate)})
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Dias sem registro permanecem desconhecidos
            </p>
          </div>

          <dl className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200/70 dark:border-stone-800 p-4">
              <dt className="text-xs text-stone-500 dark:text-stone-400">
                Dias com algum registro
              </dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums text-stone-900 dark:text-stone-50">
                {coverage.daysWithEntry}{' '}
                <span className="text-sm font-normal text-stone-500">
                  / {coverage.periodDays}
                </span>
              </dd>
            </div>

            <div className="rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200/70 dark:border-stone-800 p-4">
              <dt className="text-xs text-stone-500 dark:text-stone-400">
                Dias sem registro
              </dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums text-stone-900 dark:text-stone-50">
                {coverage.daysWithoutEntry}
              </dd>
            </div>

            <div className="rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200/70 dark:border-stone-800 p-4">
              <dt className="text-xs text-stone-500 dark:text-stone-400">
                Com os 5 blocos padrão
              </dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums text-stone-900 dark:text-stone-50">
                {coverage.daysWithAllFiveDefault}
              </dd>
            </div>
          </dl>

          <div className="mt-5 pt-4 border-t border-stone-100 dark:border-stone-800/80 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {availableDimensions.map((dimId) => {
              const stat = coverage.dimensionCounts[dimId];
              return (
                <div key={dimId} className="text-xs">
                  <p className="font-medium text-stone-700 dark:text-stone-300 truncate">
                    {DIMENSIONS_BY_ID[dimId].title}
                  </p>
                  <p className="mt-0.5 font-mono-tabular text-stone-500 dark:text-stone-400">
                    {stat.count} resp. · {stat.percentOfPeriod}%
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Consolidated Longitudinal Multi-Metric Chart */}
        <section className="rounded-2xl bg-white dark:bg-[#1A1B18] border border-stone-200 dark:border-stone-800 p-6 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-stone-900 dark:text-stone-100">
                Gráfico longitudinal consolidado
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-stone-600 dark:text-stone-400">
                Todas as métricas na mesma linha do tempo. Ative ou oculte dimensões
                para facilitar a leitura em consultas.
              </p>
            </div>
          </div>

          <LongitudinalChart
            store={store}
            activeDimensions={availableDimensions}
            startDate={coverage.startDate}
            endDate={coverage.endDate}
            onOpenDateInRegistrar={onOpenDateInRegistrar}
          />
        </section>

        {/* Multi-Dimension Rhythm Matrix */}
        <RhythmMatrix
          store={store}
          activeDimensions={availableDimensions}
          selectedDimension={activeDimId}
          startDate={coverage.startDate}
          endDate={coverage.endDate}
          discreetMode={hideSensitive}
          onOpenDateInRegistrar={onOpenDateInRegistrar}
        />

        {/* Dimension Picker for Detailed Breakdown */}
        <div
          className="flex flex-wrap gap-2"
          role="tablist"
          aria-label="Escolher dimensão"
        >
          {availableDimensions.map((dimId) => {
            const active = dimId === activeDimId;
            return (
              <button
                key={dimId}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedDimension(dimId)}
                className={`min-h-[44px] px-4 py-2 rounded-xl border text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-emerald-700 border-emerald-700 text-white dark:bg-emerald-500 dark:border-emerald-400 dark:text-stone-950'
                    : 'bg-white border-stone-200 text-stone-700 hover:bg-stone-50 dark:bg-[#1A1B18] dark:border-stone-800 dark:text-stone-300 dark:hover:bg-stone-800'
                }`}
              >
                {DIMENSIONS_BY_ID[dimId].title}
              </button>
            );
          })}
        </div>

        {/* Distribution & Compact 5-row Timeline for selected dimension */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#1A1B18] border border-stone-200 dark:border-stone-800 p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
                Distribuição — {activeDimDef.title}
              </h2>
              <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                Considera apenas os {distribution.answeredDays} dias respondidos neste
                período ({distribution.scaleTotal} na escala de 5 posições).
              </p>
            </div>

            {distribution.answeredDays === 0 ? (
              <div className="py-6 text-sm text-stone-500 dark:text-stone-400">
                Nenhuma resposta registrada para {activeDimDef.title} nos últimos{' '}
                {periodDays} dias.
              </div>
            ) : (
              <div className="space-y-3">
                {activeDimDef.scaleOptions.map((opt) => {
                  const count = distribution.scaleCounts[opt.value];
                  const pct = distribution.scalePercentages[opt.value];
                  return (
                    <div key={opt.value} className="space-y-1">
                      <div className="flex items-baseline justify-between text-xs">
                        <span className="text-stone-800 dark:text-stone-200 font-medium">
                          {opt.value}. {opt.label}
                        </span>
                        <span className="font-mono-tabular text-stone-600 dark:text-stone-400">
                          {count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-700 dark:bg-emerald-400 transition-all duration-200"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}

                {(distribution.extraCounts.varied > 0 ||
                  distribution.extraCounts.unable > 0 ||
                  distribution.detailsOnlyCount > 0) && (
                  <div className="pt-3 border-t border-stone-100 dark:border-stone-800/80 text-xs text-stone-600 dark:text-stone-400 space-y-1">
                    <p className="font-medium text-stone-700 dark:text-stone-300">
                      Registros fora da escala de 5 posições:
                    </p>
                    {distribution.extraCounts.varied > 0 && (
                      <p className="font-mono-tabular">
                        Variou bastante: {distribution.extraCounts.varied} dia(s)
                      </p>
                    )}
                    {distribution.extraCounts.unable > 0 && (
                      <p className="font-mono-tabular">
                        Não consegui avaliar: {distribution.extraCounts.unable} dia(s)
                      </p>
                    )}
                    {distribution.detailsOnlyCount > 0 && (
                      <p className="font-mono-tabular">
                        Apenas detalhes complementares: {distribution.detailsOnlyCount}{' '}
                        dia(s)
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#1A1B18] border border-stone-200 dark:border-stone-800 p-6">
            <div className="flex items-baseline justify-between gap-2 mb-3">
              <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
                Linha do tempo — {activeDimDef.title}
              </h2>
              <span className="text-xs text-stone-500 dark:text-stone-400">
                Toque para abrir · role para mais datas
              </span>
            </div>

            <div className="max-h-[225px] overflow-y-auto divide-y divide-stone-100 dark:divide-stone-800/70 pr-1">
              {timelineDates.map((date) => {
                const res = store.dailyEntries[date]?.responses[activeDimId];
                const label =
                  res?.value !== undefined
                    ? `${isScaleValue(res.value) ? `${res.value}/5 · ` : ''}${getDimensionValueLabel(
                        activeDimId,
                        res.value
                      )}`
                    : res && Object.keys(res.details ?? {}).length > 0
                    ? 'Somente detalhes complementares'
                    : null;

                return (
                  <button
                    key={date}
                    type="button"
                    onClick={() => onOpenDateInRegistrar(date)}
                    className="w-full min-h-[44px] py-2 px-2 flex items-center justify-between gap-3 text-left hover:bg-stone-50 dark:hover:bg-stone-800/50 rounded-lg transition-colors cursor-pointer"
                  >
                    <span className="text-xs font-mono-tabular text-stone-600 dark:text-stone-400 shrink-0">
                      {formatDateBR(date)}
                    </span>
                    <span
                      className={`text-xs truncate ${
                        label
                          ? 'font-medium text-stone-900 dark:text-stone-100'
                          : 'text-stone-400 dark:text-stone-500'
                      }`}
                    >
                      {label
                        ? hideSensitive
                          ? 'Registro salvo (modo discreto)'
                          : label
                        : 'Sem registro (desconhecido)'}
                    </span>
                    <ArrowUpRight
                      className="w-3.5 h-3.5 text-stone-400 shrink-0"
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Individual Reference & Posterior Comparison */}
        <section className="rounded-2xl bg-white dark:bg-[#1A1B18] border border-stone-200 dark:border-stone-800 p-6 space-y-6">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
                Referência individual — {activeDimDef.title}
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-stone-600 dark:text-stone-400 max-w-2xl">
                Descreve sua distribuição em uma janela de 28 dias com ao menos 14
                observações válidas. Não é um estado ideal, saudável ou meta de
                comportamento.
              </p>
            </div>

            {refStatus.activeReference && !refStatus.isPinned && (
              <button
                type="button"
                onClick={() => onPinReference(activeDimId)}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 dark:bg-emerald-500 dark:text-stone-950 dark:hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Lock className="w-4 h-4" aria-hidden="true" />
                <span>Fixar esta referência</span>
              </button>
            )}

            {refStatus.isPinned && refStatus.recalibrationCandidate && (
              <button
                type="button"
                onClick={() => onPinReference(activeDimId)}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-stone-300 dark:border-stone-700 text-sm font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                <span>Recalibrar nova versão</span>
              </button>
            )}
          </div>

          {!refStatus.activeReference ? (
            <div className="rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200/80 dark:border-stone-800 p-4 text-sm text-stone-600 dark:text-stone-300">
              Referência ainda indisponível para {activeDimDef.title}: há{' '}
              <strong className="tabular-nums">{refStatus.totalValidObservations}</strong>{' '}
              observações válidas registradas. São necessárias ao menos{' '}
              <strong className="tabular-nums">14</strong> observações dentro de uma
              janela de 28 dias.
            </div>
          ) : (
            <div className="space-y-5">
              <div className="text-xs text-stone-600 dark:text-stone-300 flex flex-wrap gap-x-4 gap-y-1">
                <span>
                  Status:{' '}
                  <strong>
                    {refStatus.isPinned && refStatus.latestPinned
                      ? `Fixada (versão ${refStatus.latestPinned.version})`
                      : 'Calculada dinamicamente (não fixada)'}
                  </strong>
                </span>
                <span className="font-mono-tabular">
                  Janela: {formatDateBR(refStatus.activeReference.windowStart)} –{' '}
                  {formatDateBR(refStatus.activeReference.windowEnd)}
                </span>
                <span className="tabular-nums">
                  Observações na janela: {refStatus.activeReference.totalObservations}
                </span>
              </div>

              {refStatus.pinnedVersions.length > 0 && (
                <div className="text-xs text-stone-500 dark:text-stone-400">
                  Versões preservadas:{' '}
                  {refStatus.pinnedVersions
                    .map(
                      (v) =>
                        `v${v.version} (${formatDateShortBR(
                          v.windowStart
                        )}–${formatDateShortBR(v.windowEnd)}, ${
                          v.totalObservations
                        } obs.)`
                    )
                    .join(' · ')}
                </div>
              )}

              {posteriorComparison ? (
                <div className="space-y-3 pt-2 border-t border-stone-100 dark:border-stone-800/80">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                      Comparação com o período posterior (
                      {formatDateBR(posteriorComparison.posteriorStart)} –{' '}
                      {formatDateBR(posteriorComparison.posteriorEnd)})
                    </h3>
                    <p className="text-xs font-mono-tabular text-stone-500 dark:text-stone-400">
                      {posteriorComparison.posteriorCount} obs. em{' '}
                      {posteriorComparison.posteriorCalendarDays} dias (cobertura{' '}
                      {posteriorComparison.posteriorCoveragePct}%)
                      {posteriorComparison.gaps
                        ? ` · intervalos: mín ${posteriorComparison.gaps.min}d, mediana ${posteriorComparison.gaps.median}d, máx ${posteriorComparison.gaps.max}d`
                        : ''}
                    </p>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs sm:text-sm border-collapse">
                      <thead>
                        <tr className="border-b border-stone-200 dark:border-stone-800 text-stone-500 dark:text-stone-400">
                          <th className="py-2 pr-4 font-medium">Posição</th>
                          <th className="py-2 px-3 font-medium text-right">Referência</th>
                          <th className="py-2 px-3 font-medium text-right">Posterior</th>
                          <th className="py-2 pl-3 font-medium text-right">Diferença</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100 dark:divide-stone-800/70">
                        {posteriorComparison.rows.map((row) => (
                          <tr key={row.value}>
                            <td className="py-2.5 pr-4 text-stone-800 dark:text-stone-200">
                              {row.value}. {row.label}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono-tabular text-stone-600 dark:text-stone-300">
                              {row.referencePct}% ({row.referenceCount})
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono-tabular text-stone-900 dark:text-stone-100">
                              {row.posteriorPct}% ({row.posteriorCount})
                            </td>
                            <td className="py-2.5 pl-3 text-right font-mono-tabular text-stone-700 dark:text-stone-300">
                              {row.diffPercentagePoints > 0
                                ? `+${row.diffPercentagePoints} p.p.`
                                : `${row.diffPercentagePoints} p.p.`}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    A comparação apresenta apenas frequências relativas e diferenças em
                    pontos percentuais. Não classifica respostas como boas ou ruins e não
                    indica melhora, piora ou mudança clínica.
                  </p>
                </div>
              ) : (
                <p className="text-xs text-stone-500 dark:text-stone-400 pt-2 border-t border-stone-100 dark:border-stone-800/80">
                  A comparação com o período posterior aparece quando houver ao menos 5
                  observações válidas após{' '}
                  {formatDateBR(refStatus.activeReference.windowEnd)}.
                </p>
              )}

              {reviewSuggestion && (
                <div className="rounded-xl bg-stone-50 dark:bg-stone-900/70 border border-stone-200 dark:border-stone-800 p-4 space-y-1.5">
                  <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                    Convite para revisar registros e referência
                  </p>
                  <p className="text-xs leading-relaxed text-stone-600 dark:text-stone-300">
                    Duas janelas consecutivas de 28 dias após a referência (
                    {reviewSuggestion.windows
                      .map(
                        (w) =>
                          `${formatDateShortBR(w.startDate)}–${formatDateShortBR(
                            w.endDate
                          )} (${w.count} obs.)`
                      )
                      .join(' e ')}
                    ) apresentaram distribuição distinta da referência atual. Esse é
                    apenas um critério exploratório de apresentação — não constitui
                    diagnóstico, risco ou previsão. A referência original permanece
                    preservada.
                  </p>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Sustained Sequences & Joint Context */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <div className="rounded-2xl bg-white dark:bg-[#1A1B18] border border-stone-200 dark:border-stone-800 p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
                Repetições e sequências — {activeDimDef.title}
              </h2>
              <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                Destaca sequências de ao menos 3 observações iguais distribuídas por 4
                dias ou mais, sem intervalo superior a 7 dias. Dias sem registro
                continuam desconhecidos.
              </p>
            </div>

            {sequences.length === 0 ? (
              <p className="text-sm text-stone-500 dark:text-stone-400">
                Nenhuma sequência sustentada identificada para esta dimensão no período.
              </p>
            ) : (
              <ul className="divide-y divide-stone-100 dark:divide-stone-800/80">
                {sequences.map((seq, idx) => (
                  <li key={`${seq.startDate}-${idx}`} className="py-3 text-xs space-y-1">
                    <p className="font-semibold text-stone-900 dark:text-stone-100">
                      {getDimensionValueLabel(seq.dimensionId, seq.value)}
                    </p>
                    <p className="font-mono-tabular text-stone-600 dark:text-stone-400">
                      {formatDateBR(seq.startDate)} a {formatDateBR(seq.endDate)} ·{' '}
                      {seq.observationCount} observações em {seq.calendarSpanDays} dias
                      (maior intervalo: {seq.maxGapDays}d)
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#1A1B18] border border-stone-200 dark:border-stone-800 p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
                Visão conjunta e proximidade temporal
              </h2>
              <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                Combinações repetidas (mínimo 3 datas) e acontecimentos ou alterações de
                cadastro próximos (±1 dia). Proximidade temporal não demonstra
                causalidade.
              </p>
            </div>

            {!hideSensitive && jointCombinations.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-stone-800 dark:text-stone-200">
                  Combinações observadas em 3 ou mais datas
                </p>
                <ul className="space-y-2">
                  {jointCombinations.slice(0, 6).map((combo, idx) => (
                    <li
                      key={idx}
                      className="rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200/70 dark:border-stone-800 p-3 text-xs"
                    >
                      <p className="font-medium text-stone-900 dark:text-stone-100">
                        {DIMENSIONS_BY_ID[combo.dimA].title}:{' '}
                        {getDimensionValueLabel(combo.dimA, combo.valA)} +{' '}
                        {DIMENSIONS_BY_ID[combo.dimB].title}:{' '}
                        {getDimensionValueLabel(combo.dimB, combo.valB)}
                      </p>
                      <p className="mt-1 font-mono-tabular text-stone-500 dark:text-stone-400">
                        {combo.dates.length} datas:{' '}
                        {combo.dates.map(formatDateShortBR).join(', ')}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {hideSensitive ? (
              <p className="text-sm text-stone-500 dark:text-stone-400">
                Combinações, acontecimentos e alterações de medicação ficam ocultos enquanto o
                modo discreto estiver ativo.
              </p>
            ) : nearbyContextDays.length > 0 ? (
              <div className="space-y-2 pt-2 border-t border-stone-100 dark:border-stone-800/80">
                <p className="text-xs font-semibold text-stone-800 dark:text-stone-200">
                  Datas com registros e contexto próximo
                </p>
                <div className="max-h-[225px] overflow-y-auto divide-y divide-stone-100 dark:divide-stone-800/70">
                  {nearbyContextDays.map((item) => (
                    <div key={item.date} className="py-3 text-xs space-y-1">
                      <p className="font-mono-tabular font-semibold text-stone-900 dark:text-stone-100">
                        {formatDateBR(item.date)}
                      </p>
                      <p className="text-stone-600 dark:text-stone-300">
                        {item.answeredDimensions
                          .map(
                            (d) =>
                              `${DIMENSIONS_BY_ID[d.dimensionId].title}: ${
                                d.value !== undefined
                                  ? getDimensionValueLabel(d.dimensionId, d.value)
                                  : 'detalhes'
                              }`
                          )
                          .join(' · ')}
                      </p>
                      {item.nearbyEvents.map((ev) => (
                        <p key={ev.id} className="text-stone-500 dark:text-stone-400">
                          Acontecimento (
                          {ev.offsetDays === 0
                            ? 'mesmo dia'
                            : ev.offsetDays === -1
                            ? '1 dia antes'
                            : '1 dia depois'}
                          ): {ev.title} ({EVENT_CATEGORY_LABELS[ev.category]})
                        </p>
                      ))}
                      {item.sameDayMedChanges.map((chg) => (
                        <p key={chg.id} className="text-stone-500 dark:text-stone-400">
                          Alteração de cadastro (
                          {medicationsById[chg.medicationId] ?? 'Medicação'}):{' '}
                          {chg.changes
                            .map((c) => `${c.previousValue} → ${c.newValue}`)
                            .join(', ')}{' '}
                          (registro cadastral, não comprova mudança efetiva de uso)
                        </p>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              jointCombinations.length === 0 && (
                <p className="text-sm text-stone-500 dark:text-stone-400">
                  Nenhuma combinação recorrente ou acontecimento próximo registrado
                  neste período.
                </p>
              )
            )}
          </div>
        </section>
      </div>

      <ConsultationSummaryModal
        open={summaryOpen}
        onClose={() => setSummaryOpen(false)}
        store={store}
        activeDimensions={availableDimensions}
        periodDays={periodDays}
        includeCycleOption={modules.menstrualCycle}
        discreetMode={discreetMode}
      />
    </div>
  );
};
