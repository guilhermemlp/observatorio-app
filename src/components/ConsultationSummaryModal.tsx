import { Check, Copy, Download, Printer, X } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { computeCycleSummary } from '../domain/cycle';
import { getMedicationLifecycleStatus, isMedicationActiveOnDate } from '../domain/medications';
import {
  DIMENSIONS_BY_ID,
  EVENT_CATEGORY_LABELS,
  MEDICATION_STATUS_LABELS,
} from '../domain/dimensions';
import {
  computeDimensionDistribution,
  computePeriodCoverage,
  getReferenceStatus,
} from '../domain/reference';
import type { DimensionId, ObservatorioStore } from '../domain/types';
import { addDaysISO, formatDateBR, getTodayISO } from '../lib/date';
import { triggerFileDownload } from '../lib/exports';
import { LongitudinalChart } from './LongitudinalChart';
import { useDialogFocus } from '../hooks/useDialogFocus';

interface ConsultationSummaryModalProps {
  open: boolean;
  onClose: () => void;
  store: ObservatorioStore;
  activeDimensions: DimensionId[];
  periodDays: 7 | 14 | 28;
  includeCycleOption?: boolean;
  discreetMode?: boolean;
}

export const ConsultationSummaryModal: React.FC<ConsultationSummaryModalProps> = ({
  open,
  onClose,
  store,
  activeDimensions,
  periodDays,
  includeCycleOption = false,
  discreetMode = false,
}) => {
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  const [selectedDimensions, setSelectedDimensions] = useState<DimensionId[]>(activeDimensions);
  const [includeNotebook, setIncludeNotebook] = useState(true);
  const [includeMedications, setIncludeMedications] = useState(true);
  const [includeCycle, setIncludeCycle] = useState(false);
  const [sensitiveOptionsConfirmed, setSensitiveOptionsConfirmed] = useState(false);

  useEffect(() => {
    setSelectedDimensions(activeDimensions);
  }, [activeDimensions]);

  useEffect(() => {
    if (!open) {
      setSensitiveOptionsConfirmed(false);
      return;
    }
    if (discreetMode) {
      setSensitiveOptionsConfirmed(false);
      setIncludeNotebook(false);
      setIncludeMedications(false);
      setIncludeCycle(false);
    }
  }, [open, discreetMode]);

  const sensitiveOptionsVisible = !discreetMode || sensitiveOptionsConfirmed;
  const shouldIncludeNotebook = sensitiveOptionsVisible && includeNotebook;
  const shouldIncludeMedications = sensitiveOptionsVisible && includeMedications;
  const shouldIncludeCycle = sensitiveOptionsVisible && includeCycle;

  const confirmSensitiveOptions = () => {
    if (discreetMode && !sensitiveOptionsConfirmed) {
      setIncludeNotebook(false);
      setIncludeMedications(false);
      
      setIncludeCycle(false);
      setSensitiveOptionsConfirmed(true);
    }
  };

  const today = getTodayISO();
  const startDate = addDaysISO(today, -(periodDays - 1));
  const hasCycleRecords =
    includeCycleOption || Object.keys(store.cycleEntries).length > 0;

  const summaryText = useMemo(() => {
    const coverage = computePeriodCoverage(store.dailyEntries, periodDays, today);
    const lines: string[] = [];

    lines.push('RESUMO DESCRITIVO DE OBSERVAÇÕES — OBSERVATÓRIO');
    lines.push(
      `Período: ${formatDateBR(coverage.startDate)} a ${formatDateBR(
        coverage.endDate
      )} (${periodDays} dias)`
    );
    lines.push(
      `Cobertura: ${coverage.daysWithEntry} dias com algum registro · ${coverage.daysWithoutEntry} dias sem registro (desconhecidos) · ${coverage.daysWithAllFiveDefault} dias com os 5 blocos padrão.`
    );
    lines.push('');
    lines.push('DISTRIBUIÇÃO POR DIMENSÃO (somente dias respondidos):');

    for (const dimId of selectedDimensions) {
      const def = DIMENSIONS_BY_ID[dimId];
      const dist = computeDimensionDistribution(
        store.dailyEntries,
        dimId,
        coverage.startDate,
        coverage.endDate
      );
      const refStatus = getReferenceStatus(store, dimId);
      if (dist.answeredDays === 0) {
        lines.push(`- ${def.title}: sem respostas no período.`);
        continue;
      }
      const scaleSummary = def.scaleOptions
        .filter((o) => dist.scaleCounts[o.value] > 0)
        .map(
          (o) =>
            `${o.label}: ${dist.scaleCounts[o.value]} (${dist.scalePercentages[o.value]}%)`
        )
        .join(' | ');
      const extras: string[] = [];
      if (dist.extraCounts.varied > 0) {
        extras.push(`Variou bastante: ${dist.extraCounts.varied}`);
      }
      if (dist.extraCounts.unable > 0) {
        extras.push(`Não consegui avaliar: ${dist.extraCounts.unable}`);
      }
      const refNote =
        refStatus.isPinned && refStatus.latestPinned
          ? ` [Ref. fixada v${refStatus.latestPinned.version}: ${formatDateBR(
              refStatus.latestPinned.windowStart
            )}–${formatDateBR(refStatus.latestPinned.windowEnd)}]`
          : '';

      lines.push(
        `- ${def.title} (${dist.answeredDays} dias respondidos)${refNote}: ${
          scaleSummary || 'apenas opções fora da escala/detalhes'
        }${extras.length > 0 ? ` · ${extras.join(', ')}` : ''}`
      );
    }

    if (shouldIncludeNotebook) {
      const periodEvents = store.events
        .filter((e) => e.date >= coverage.startDate && e.date <= coverage.endDate)
        .sort((a, b) => a.date.localeCompare(b.date));
      lines.push('');
      lines.push(`ACONTECIMENTOS NO PERÍODO (${periodEvents.length}):`);
      if (periodEvents.length === 0) {
        lines.push('- Nenhum acontecimento registrado neste período.');
      } else {
        for (const ev of periodEvents) {
          lines.push(
            `- ${formatDateBR(ev.date)} · ${ev.title} (${
              EVENT_CATEGORY_LABELS[ev.category]
            }${ev.intensity ? `, intensidade ${ev.intensity}/5` : ''})`
          );
          if (ev.description?.trim()) {
            lines.push(`  ${ev.description.trim()}`);
          }
        }
      }
    }

    if (shouldIncludeMedications) {
      const periodLogs = store.medicationLogs.filter(
        (l) => l.date >= coverage.startDate && l.date <= coverage.endDate
      );
      const relevantMeds = store.medications.filter(
        (med) =>
          isMedicationActiveOnDate(med, today) ||
          periodLogs.some((log) => log.medicationId === med.id)
      );
      lines.push('');
      lines.push('MEDICAÇÕES (ativas hoje ou com registros no período):');
      if (relevantMeds.length === 0) {
        lines.push('- Nenhuma medicação ativa hoje ou com uso registrado no período.');
      } else {
        for (const m of relevantMeds) {
          const lifecycle = getMedicationLifecycleStatus(m, today);
          const lifecycleLabel =
            lifecycle === 'active'
              ? 'ativa hoje'
              : lifecycle === 'ended'
              ? `encerrada em ${m.endDate ? formatDateBR(m.endDate) : 'data não informada'}`
              : lifecycle === 'archived'
              ? 'arquivada'
              : `início previsto para ${formatDateBR(m.startDate)}`;
          const logsForMed = periodLogs.filter((l) => l.medicationId === m.id);
          const byStatus = logsForMed.reduce((acc, l) => {
            const label = MEDICATION_STATUS_LABELS[l.status];
            acc[label] = (acc[label] ?? 0) + 1;
            return acc;
          }, {} as Record<string, number>);
          const logStr =
            logsForMed.length > 0
              ? ` · Uso registrado (${logsForMed.length}): ${Object.entries(byStatus)
                  .map(([k, v]) => `${k}: ${v}`)
                  .join(', ')}`
              : '';
          lines.push(
            `- ${m.name} [${lifecycleLabel}]${m.dose ? ` (${m.dose})` : ''}${
              m.frequency ? ` · ${m.frequency}` : ''
            }${logStr}`
          );
        }
      }
    }

    if (shouldIncludeNotebook) {
      const periodNotes = store.notes
        .filter((n) => n.date >= coverage.startDate && n.date <= coverage.endDate)
        .sort((a, b) => a.date.localeCompare(b.date));
      lines.push('');
      lines.push(`ANOTAÇÕES DO CADERNO NO PERÍODO (${periodNotes.length}):`);
      if (periodNotes.length === 0) {
        lines.push('- Nenhuma anotação registrada neste período.');
      } else {
        for (const n of periodNotes) {
          lines.push(`- ${formatDateBR(n.date)}: ${n.content}`);
        }
      }
    }

    if (shouldIncludeCycle && hasCycleRecords) {
      const cycleSummary = computeCycleSummary(store.cycleEntries, startDate, today);
      lines.push('');
      lines.push(`CICLO MENSTRUAL (${cycleSummary.totalEntries} registros):`);
      if (cycleSummary.startDates.length > 0) {
        lines.push(
          `- Inícios informados: ${cycleSummary.startDates.map(formatDateBR).join(', ')}`
        );
      } else {
        lines.push('- Nenhum início de ciclo informado.');
      }
      if (cycleSummary.intervalsDays.length > 0) {
        lines.push(
          `- Intervalos observados: ${cycleSummary.intervalsDays
            .map(
              (item) =>
                `${item.days} dias (${formatDateBR(item.from)}–${formatDateBR(item.to)})`
            )
            .join(' · ')}`
        );
      }
      if (cycleSummary.bleedingDurations.length > 0) {
        lines.push(
          `- Durações de sangramento: ${cycleSummary.bleedingDurations
            .map(
              (item) =>
                `${item.days} dias (${formatDateBR(item.start)}–${formatDateBR(item.end)})`
            )
            .join(' · ')}`
        );
      }
    }

    lines.push('');
    lines.push(
      'Nota: documento descritivo gerado a partir de autorregistros pessoais locais. Não constitui diagnóstico, avaliação clínica ou relação causal.'
    );

    return lines.join('\n');
  }, [
    store,
    selectedDimensions,
    periodDays,
    today,
    shouldIncludeNotebook,
    shouldIncludeMedications,
    shouldIncludeCycle,
    hasCycleRecords,
  ]);

  const dialogRef = useDialogFocus<HTMLDivElement>(open, onClose);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(summaryText);
        setCopyStatus('copied');
        setTimeout(() => setCopyStatus('idle'), 2500);
        return;
      }
      throw new Error('Clipboard API indisponível');
    } catch {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = summaryText;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(textarea);
        if (ok) {
          setCopyStatus('copied');
          setTimeout(() => setCopyStatus('idle'), 2500);
          return;
        }
      } catch {
        // Fallback failed as well
      }
      setCopyStatus('error');
      setTimeout(() => setCopyStatus('idle'), 4500);
    }
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="consultation-summary-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 backdrop-blur-xs p-4 print:static print:bg-white print:p-0"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="print-light w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-[#1A1B18] border border-stone-200 dark:border-stone-800 shadow-xl overflow-hidden print:max-w-none print:max-h-none print:border-0 print:shadow-none print:overflow-visible"
      >
        <div className="px-6 py-4 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between gap-4">
          <div>
            <h2
              id="consultation-summary-title"
              className="text-lg font-semibold text-stone-900 dark:text-stone-100"
            >
              Resumo descritivo para conversa ou consulta
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Compilação factual dos últimos {periodDays} dias ({formatDateBR(startDate)}{' '}
              – {formatDateBR(today)}), sem interpretações diagnósticas.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar resumo"
            className="no-print min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1 space-y-5 print:overflow-visible">
          {/* Optional sections selector */}
          {discreetMode && (
            <p className="no-print rounded-lg bg-stone-50 dark:bg-stone-900 px-3 py-2 text-xs leading-relaxed text-stone-600 dark:text-stone-300">
              Modo discreto ativo: acontecimentos, medicações, anotações e ciclo ficam fora do resumo até você selecionar explicitamente o que deseja incluir.
            </p>
          )}
          <section className="no-print rounded-xl border border-stone-200 dark:border-stone-800 p-4 space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">Blocos de registro</h3>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">Escolha quais dimensões deseja incluir no resumo.</p>
            </div>
            <div>
              <p className="text-xs font-medium text-stone-500 dark:text-stone-400 mb-2">Principais</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
                {activeDimensions.filter((id) => id !== 'impulsividade' && id !== 'recuperacao').map((id) => (
                  <label key={id} className="inline-flex items-center gap-2 min-h-[36px] cursor-pointer text-sm text-stone-700 dark:text-stone-300">
                    <input type="checkbox" checked={selectedDimensions.includes(id)} onChange={(e) => setSelectedDimensions((current) => e.target.checked ? [...current, id] : current.filter((item) => item !== id))} className="w-4 h-4 rounded accent-emerald-700" />
                    <span>{DIMENSIONS_BY_ID[id].title}</span>
                  </label>
                ))}
              </div>
            </div>
            {activeDimensions.some((id) => id === 'impulsividade' || id === 'recuperacao') && (
              <div>
                <p className="text-xs font-medium text-stone-500 dark:text-stone-400 mb-2">Opcionais</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
                  {activeDimensions.filter((id) => id === 'impulsividade' || id === 'recuperacao').map((id) => (
                    <label key={id} className="inline-flex items-center gap-2 min-h-[36px] cursor-pointer text-sm text-stone-700 dark:text-stone-300">
                      <input type="checkbox" checked={selectedDimensions.includes(id)} onChange={(e) => setSelectedDimensions((current) => e.target.checked ? [...current, id] : current.filter((item) => item !== id))} className="w-4 h-4 rounded accent-emerald-700" />
                      <span>{DIMENSIONS_BY_ID[id].title}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </section>
          <div className="no-print flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-stone-700 dark:text-stone-300">
            <span className="font-medium text-stone-500 dark:text-stone-400">
              Incluir no texto:
            </span>
            <label className="inline-flex items-center gap-2 min-h-[36px] cursor-pointer">
              <input
                type="checkbox"
                checked={shouldIncludeNotebook}
                onChange={(e) => {
                  confirmSensitiveOptions();
                  setIncludeNotebook(e.target.checked);
                }}
                className="w-4 h-4 rounded accent-emerald-700"
              />
              <span>Caderno (anotações e acontecimentos)</span>
            </label>
            <label className="inline-flex items-center gap-2 min-h-[36px] cursor-pointer">
              <input
                type="checkbox"
                checked={shouldIncludeMedications}
                onChange={(e) => {
                  confirmSensitiveOptions();
                  setIncludeMedications(e.target.checked);
                }}
                className="w-4 h-4 rounded accent-emerald-700"
              />
              <span>Medicações</span>
            </label>
            {hasCycleRecords && (
              <label className="inline-flex items-center gap-2 min-h-[36px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={shouldIncludeCycle}
                  onChange={(e) => {
                    confirmSensitiveOptions();
                    setIncludeCycle(e.target.checked);
                  }}
                  className="w-4 h-4 rounded accent-emerald-700"
                />
                <span>Ciclo menstrual</span>
              </label>
            )}
          </div>

          <div className="print-card rounded-xl border border-stone-200 dark:border-stone-800 p-4 bg-white dark:bg-stone-900/40">
            <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100 mb-2">
              Gráfico longitudinal consolidado
            </h3>
            <LongitudinalChart
              store={store}
              activeDimensions={activeDimensions}
              startDate={startDate}
              endDate={today}
              interactive={false}
              compact
            />
          </div>

          <pre className="print-card whitespace-pre-wrap font-sans text-xs sm:text-sm leading-relaxed text-stone-800 dark:text-stone-200 bg-stone-50 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800 rounded-xl p-4">
            {summaryText}
          </pre>
        </div>

        <div className="no-print px-6 py-4 border-t border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs">
            {copyStatus === 'error' && (
              <p role="alert" className="text-rose-700 dark:text-rose-300">
                Não foi possível copiar automaticamente. Selecione o texto acima ou baixe
                em .txt.
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2.5 ml-auto">
            <button
              type="button"
              onClick={() =>
                triggerFileDownload(
                  'observatorio-resumo-consulta.txt',
                  summaryText,
                  'text/plain;charset=utf-8'
                )
              }
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-stone-300 dark:border-stone-700 text-sm font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Baixar .txt</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-stone-300 dark:border-stone-700 text-sm font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>Imprimir / PDF</span>
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2 rounded-xl bg-emerald-800 text-white text-sm font-medium hover:bg-emerald-900 dark:bg-emerald-500 dark:text-stone-950 dark:hover:bg-emerald-400 transition-colors cursor-pointer"
            >
              {copyStatus === 'copied' ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Texto copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  <span>Copiar texto</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
