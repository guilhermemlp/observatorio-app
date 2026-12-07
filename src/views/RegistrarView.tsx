import {
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Pill,
  RotateCcw,
  StickyNote,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { PointScale } from '../components/PointScale';
import { CYCLE_FIELD_GROUPS, computeCycleSummary, hasCycleData } from '../domain/cycle';
import {
  DEFAULT_DIMENSION_IDS,
  DIMENSIONS_BY_ID,
  MEDICATION_STATUS_LABELS,
  getDimensionValueLabel,
  hasAnyDailyAnswer,
  isDimensionAnswered,
} from '../domain/dimensions';
import type {
  CycleEntry,
  DailyEntry,
  DetailAnswerValue,
  DimensionId,
  DimensionMainValue,
  DimensionResponse,
  ISODate,
  MedicationLogStatus,
  ObservatorioStore,
  OptionalModulesConfig,
} from '../domain/types';
import {
  addDaysISO,
  formatDateBR,
  formatDateLongBR,
  formatDateShortBR,
  formatWeekdayShortBR,
  getTodayISO,
} from '../lib/date';

interface RegistrarViewProps {
  store: ObservatorioStore;
  selectedDate: ISODate;
  onSelectDate: (date: ISODate) => void;
  modules: OptionalModulesConfig;
  discreetMode?: boolean;
  onSaveDaily: (entry: DailyEntry) => Promise<boolean>;
  onSaveCycle: (entry: CycleEntry) => Promise<boolean>;
  onSaveNote: (input: { id?: string; date: ISODate; content: string }) => Promise<boolean>;
  onSaveMedicationLog: (input: {
    id?: string;
    medicationId: string;
    date: ISODate;
    status: MedicationLogStatus;
    time?: string;
    notes?: string;
  }) => Promise<boolean>;
  onDirtyChange?: (dirty: boolean) => void;
}

function normalizeResponsesForCompare(
  responses: Partial<Record<DimensionId, DimensionResponse>>
): string {
  const cleaned: Record<string, DimensionResponse> = {};
  for (const [k, v] of Object.entries(responses)) {
    if (isDimensionAnswered(v)) {
      cleaned[k] = v!;
    }
  }
  return JSON.stringify(cleaned);
}

function normalizeCycleForCompare(entry: CycleEntry): string {
  const copy: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(entry)) {
    if (k === 'updatedAt') continue;
    if (v === undefined || v === '' || v === false) continue;
    if (Array.isArray(v) && v.length === 0) continue;
    copy[k] = v;
  }
  return JSON.stringify(copy);
}

const QUICK_MED_STATUSES: MedicationLogStatus[] = [
  'as_prescribed',
  'delayed',
  'missed',
  'not_taken',
];

export const RegistrarView: React.FC<RegistrarViewProps> = ({
  store,
  selectedDate,
  onSelectDate,
  modules,
  discreetMode = false,
  onSaveDaily,
  onSaveCycle,
  onSaveNote,
  onSaveMedicationLog,
  onDirtyChange,
}) => {
  const today = getTodayISO();
  const [revealSensitive, setRevealSensitive] = useState(false);
  const hideSensitive = discreetMode && !revealSensitive;

  useEffect(() => {
    if (!discreetMode) {
      setRevealSensitive(false);
    }
  }, [discreetMode]);

  const visibleDimensionIds = useMemo(() => {
    const ids: DimensionId[] = [...DEFAULT_DIMENSION_IDS];
    if (modules.impulsivity) ids.push('impulsividade');
    if (modules.recovery) ids.push('recuperacao');
    return ids;
  }, [modules.impulsivity, modules.recovery]);

  const [draftResponses, setDraftResponses] = useState<
    Partial<Record<DimensionId, DimensionResponse>>
  >({});
  const [expandedDetails, setExpandedDetails] = useState<Record<string, boolean>>({});
  const [dailyFeedback, setDailyFeedback] = useState<string | null>(null);
  const [dailyError, setDailyError] = useState<string | null>(null);

  const [cycleDraft, setCycleDraft] = useState<CycleEntry>({
    date: selectedDate,
    updatedAt: '',
  });
  const [expandedCycleGroups, setExpandedCycleGroups] = useState<Record<string, boolean>>({
    inicio: true,
    sangramento: true,
  });
  const [cycleFeedback, setCycleFeedback] = useState<string | null>(null);
  const [cycleError, setCycleError] = useState<string | null>(null);

  // Quick note & medication inline feedback state
  const [quickNoteOpen, setQuickNoteOpen] = useState(false);
  const [quickNoteText, setQuickNoteText] = useState('');
  const [quickNoteFeedback, setQuickNoteFeedback] = useState<string | null>(null);
  const [quickNoteError, setQuickNoteError] = useState<string | null>(null);
  const [quickMedFeedback, setQuickMedFeedback] = useState<string | null>(null);
  const [quickMedError, setQuickMedError] = useState<string | null>(null);

  const [pendingDateChange, setPendingDateChange] = useState<ISODate | null>(null);

  useEffect(() => {
    const existingDaily = store.dailyEntries[selectedDate];
    setDraftResponses(
      existingDaily ? structuredClone(existingDaily.responses) : {}
    );
    setDailyFeedback(null);
    setDailyError(null);

    const existingCycle = store.cycleEntries[selectedDate];
    setCycleDraft(
      existingCycle
        ? structuredClone(existingCycle)
        : { date: selectedDate, updatedAt: '' }
    );
    setCycleFeedback(null);
    setCycleError(null);
    setQuickNoteFeedback(null);
    setQuickNoteError(null);
    setQuickMedFeedback(null);
    setQuickMedError(null);
  }, [selectedDate, store.dailyEntries, store.cycleEntries]);

  const savedDailyComparable = useMemo(
    () => normalizeResponsesForCompare(store.dailyEntries[selectedDate]?.responses ?? {}),
    [store.dailyEntries, selectedDate]
  );
  const draftDailyComparable = useMemo(
    () => normalizeResponsesForCompare(draftResponses),
    [draftResponses]
  );
  const isDailyDirty = savedDailyComparable !== draftDailyComparable;

  const savedCycleComparable = useMemo(
    () =>
      normalizeCycleForCompare(
        store.cycleEntries[selectedDate] ?? { date: selectedDate, updatedAt: '' }
      ),
    [store.cycleEntries, selectedDate]
  );
  const draftCycleComparable = useMemo(
    () => normalizeCycleForCompare(cycleDraft),
    [cycleDraft]
  );
  const isCycleDirty =
    modules.menstrualCycle && savedCycleComparable !== draftCycleComparable;

  const hasUnsavedChanges = isDailyDirty || isCycleDirty;

  useEffect(() => {
    onDirtyChange?.(hasUnsavedChanges);
  }, [hasUnsavedChanges, onDirtyChange]);

  useEffect(() => {
    return () => {
      onDirtyChange?.(false);
    };
  }, [onDirtyChange]);

  const requestDateSwitch = (targetDate: ISODate) => {
    if (!targetDate || targetDate > today || targetDate === selectedDate) return;
    if (hasUnsavedChanges) {
      setPendingDateChange(targetDate);
    } else {
      onSelectDate(targetDate);
    }
  };

  const recentDates = useMemo(() => {
    const list: ISODate[] = [];
    for (let i = 6; i >= 0; i -= 1) {
      list.push(addDaysISO(today, -i));
    }
    return list;
  }, [today]);

  // Previous recorded entry before selectedDate (as passive visual context)
  const previousEntry = useMemo(() => {
    const earlierDates = Object.keys(store.dailyEntries)
      .filter((d) => d < selectedDate && hasAnyDailyAnswer(store.dailyEntries[d]))
      .sort((a, b) => b.localeCompare(a));
    return earlierDates.length > 0 ? store.dailyEntries[earlierDates[0]] : null;
  }, [store.dailyEntries, selectedDate]);

  const answeredCount = useMemo(
    () =>
      visibleDimensionIds.filter((id) => isDimensionAnswered(draftResponses[id]))
        .length,
    [visibleDimensionIds, draftResponses]
  );

  const activeMedications = useMemo(
    () => store.medications.filter((m) => !m.archived),
    [store.medications]
  );

  const logsForSelectedDate = useMemo(
    () => store.medicationLogs.filter((l) => l.date === selectedDate),
    [store.medicationLogs, selectedDate]
  );

  const updateDimensionMain = (
    dimId: DimensionId,
    val: DimensionMainValue | undefined
  ) => {
    setDailyFeedback(null);
    setDailyError(null);
    setDraftResponses((prev) => {
      const current = prev[dimId] ?? {};
      return {
        ...prev,
        [dimId]: {
          ...current,
          value: val,
        },
      };
    });
  };

  const updateDimensionDetail = (
    dimId: DimensionId,
    key: string,
    val: DetailAnswerValue
  ) => {
    setDailyFeedback(null);
    setDailyError(null);
    setDraftResponses((prev) => {
      const current = prev[dimId] ?? {};
      return {
        ...prev,
        [dimId]: {
          ...current,
          details: {
            ...(current.details ?? {}),
            [key]: val,
          },
        },
      };
    });
  };

  const toggleMultiOption = (
    dimId: DimensionId,
    key: string,
    option: string
  ) => {
    const current = draftResponses[dimId]?.details?.[key];
    const currentList = Array.isArray(current) ? current : [];
    const next = currentList.includes(option)
      ? currentList.filter((item) => item !== option)
      : [...currentList, option];
    updateDimensionDetail(dimId, key, next);
  };

  const saveDailyNow = async () => {
    if (selectedDate > today) {
      setDailyError('Datas futuras não são aceitas.');
      return;
    }
    if (!hasAnyDailyAnswer(draftResponses)) {
      setDailyError(
        'Responda pelo menos uma dimensão (posição ou detalhe complementar) para salvar o registro.'
      );
      return;
    }
    const cleanedResponses: Partial<Record<DimensionId, DimensionResponse>> = {};
    for (const [k, v] of Object.entries(draftResponses)) {
      if (isDimensionAnswered(v)) {
        cleanedResponses[k as DimensionId] = v;
      }
    }
    const saved = await onSaveDaily({
      date: selectedDate,
      responses: cleanedResponses,
      updatedAt: new Date().toISOString(),
    });
    if (!saved) {
      setDailyError('Não foi possível confirmar a gravação. Suas respostas permanecem no formulário; confira o aviso de armazenamento antes de tentar novamente.');
      return;
    }
    setDailyError(null);
    setDailyFeedback(`Registro diário de ${formatDateBR(selectedDate)} salvo localmente.`);
  };

  const handleSaveDailySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveDailyNow();
  };

  const handleClearDailyDraft = () => {
    setDraftResponses({});
    setDailyFeedback(null);
    setDailyError(null);
  };

  const handleSaveQuickNote = async () => {
    if (!quickNoteText.trim()) return;
    const saved = await onSaveNote({
      date: selectedDate,
      content: quickNoteText.trim(),
    });
    if (!saved) {
      setQuickNoteError('Não foi possível confirmar a gravação. O texto foi mantido neste campo.');
      return;
    }
    setQuickNoteError(null);
    setQuickNoteText('');
    setQuickNoteFeedback(`Anotação salva no Caderno para ${formatDateBR(selectedDate)}.`);
  };

  const handleSaveCycleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedDate > today) {
      setCycleError('Datas futuras não são aceitas.');
      return;
    }
    if (!hasCycleData(cycleDraft)) {
      setCycleError('Preencha ao menos um campo do ciclo menstrual antes de salvar.');
      return;
    }
    if (cycleDraft.cycleStartDate && cycleDraft.cycleStartDate > today) {
      setCycleError('A data de início do ciclo não pode ser futura.');
      return;
    }
    if (cycleDraft.bleedingEndDate && cycleDraft.bleedingEndDate > today) {
      setCycleError('A data de término do sangramento não pode ser futura.');
      return;
    }
    const saved = await onSaveCycle({
      ...cycleDraft,
      date: selectedDate,
      updatedAt: new Date().toISOString(),
    });
    if (!saved) {
      setCycleError('Não foi possível confirmar a gravação. Os campos preenchidos foram mantidos; confira o aviso de armazenamento.');
      return;
    }
    setCycleError(null);
    setCycleFeedback(
      `Registro do ciclo menstrual para ${formatDateBR(selectedDate)} salvo.`
    );
  };

  const cycleSummary = useMemo(
    () => computeCycleSummary(store.cycleEntries),
    [store.cycleEntries]
  );

  const isExistingDaily = hasAnyDailyAnswer(store.dailyEntries[selectedDate]);

  return (
    <div className="space-y-8">
      {discreetMode && (
        <div className="rounded-xl bg-[#F2EFE8] dark:bg-[#1E201C] border border-stone-200 dark:border-stone-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <p className="text-stone-700 dark:text-stone-300 flex items-center gap-2">
            <EyeOff className="w-4 h-4 text-stone-500 shrink-0" aria-hidden="true" />
            <span>
              {hideSensitive
                ? 'Modo discreto ativo: histórico anterior, medicações e atalho de notas ocultos.'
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
                <span>Exibir nesta tela</span>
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

      {/* Date header, progress, and quick 7-day strip */}
      <section className="rounded-2xl bg-white dark:bg-[#1A1B18] border border-stone-200 dark:border-stone-800 p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {selectedDate === today ? 'Data atual' : 'Data anterior'} ·{' '}
              {isExistingDaily ? 'Com registro salvo (revisão/edição)' : 'Novo registro'} ·{' '}
              <span className="tabular-nums font-medium text-stone-700 dark:text-stone-300">
                {answeredCount} de {visibleDimensionIds.length} blocos preenchidos
              </span>
            </p>
            <h1 className="mt-1 text-xl sm:text-2xl font-semibold text-stone-900 dark:text-stone-50">
              {formatDateLongBR(selectedDate)}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isDailyDirty && (
              <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                Alterações não salvas
              </span>
            )}
            <label
              htmlFor="registrar-date-input"
              className="text-xs font-medium text-stone-600 dark:text-stone-300 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Calendar className="w-4 h-4" aria-hidden="true" />
              <span>Data:</span>
            </label>
            <input
              id="registrar-date-input"
              type="date"
              max={today}
              value={selectedDate}
              onChange={(e) => requestDateSwitch(e.target.value)}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 text-sm font-mono-tabular text-stone-900 dark:text-stone-100"
            />
          </div>
        </div>

        <div className="mt-5 grid grid-cols-7 gap-1.5">
          {recentDates.map((d) => {
            const active = d === selectedDate;
            const saved = hasAnyDailyAnswer(store.dailyEntries[d]);
            return (
              <button
                key={d}
                type="button"
                onClick={() => requestDateSwitch(d)}
                className={`min-h-[56px] rounded-xl border px-1 py-2 flex flex-col items-center justify-center transition-colors cursor-pointer ${
                  active
                    ? 'bg-stone-900 border-stone-900 text-white dark:bg-stone-100 dark:border-stone-100 dark:text-stone-900'
                    : 'bg-stone-50/70 border-stone-200 text-stone-700 hover:bg-stone-100 dark:bg-stone-900/50 dark:border-stone-800 dark:text-stone-300 dark:hover:bg-stone-800'
                }`}
              >
                <span className="text-[11px] opacity-80">{formatWeekdayShortBR(d)}</span>
                <span className="text-xs font-semibold font-mono-tabular mt-0.5">
                  {formatDateShortBR(d)}
                </span>
                <span className="mt-1 text-[10px] leading-none">
                  {saved ? 'Salvo' : '—'}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Daily check-in form */}
      <form onSubmit={handleSaveDailySubmit} className="space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {visibleDimensionIds.map((dimId) => {
            const def = DIMENSIONS_BY_ID[dimId];
            const response = draftResponses[dimId];
            const isExpanded = Boolean(expandedDetails[dimId]);
            const answered = isDimensionAnswered(response);
            const prevDimVal = previousEntry?.responses[dimId]?.value;

            return (
              <article
                key={dimId}
                className="rounded-2xl bg-white dark:bg-[#1A1B18] border border-stone-200 dark:border-stone-800 p-5 sm:p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div>
                      <h2 className="text-base sm:text-lg font-semibold text-stone-900 dark:text-stone-100">
                        {def.title}
                      </h2>
                      <p className="mt-1 text-xs sm:text-sm text-stone-600 dark:text-stone-400">
                        {def.summary}
                      </p>
                      {!hideSensitive && previousEntry && prevDimVal !== undefined && (
                        <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400 font-mono-tabular">
                          Último registro ({formatDateShortBR(previousEntry.date)}):{' '}
                          {getDimensionValueLabel(dimId, prevDimVal)}
                        </p>
                      )}
                    </div>
                    {answered && (
                      <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0">
                        Respondido
                      </span>
                    )}
                  </div>

                  <PointScale
                    dimensionId={dimId}
                    scaleOptions={def.scaleOptions}
                    extraOptions={def.extraOptions}
                    value={response?.value}
                    onChange={(val) => updateDimensionMain(dimId, val)}
                  />

                  {def.centerIsReferenceNote && (
                    <p className="mt-3 text-xs text-stone-500 dark:text-stone-400">
                      {def.centerIsReferenceNote}
                    </p>
                  )}
                </div>

                <div className="mt-5 pt-4 border-t border-stone-100 dark:border-stone-800/80">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() =>
                      setExpandedDetails((prev) => ({
                        ...prev,
                        [dimId]: !prev[dimId],
                      }))
                    }
                    className="w-full min-h-[44px] flex items-center justify-between text-xs sm:text-sm font-medium text-stone-700 dark:text-stone-300 hover:text-stone-950 dark:hover:text-white transition-colors cursor-pointer"
                  >
                    <span>Detalhes complementares (opcional)</span>
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                    )}
                  </button>

                  {isExpanded && (
                    <div className="mt-4 space-y-4">
                      {def.details.map((field) => {
                        const rawVal = response?.details?.[field.key];
                        if (field.type === 'single' && field.options) {
                          return (
                            <div key={field.key} className="space-y-2">
                              <p className="text-xs font-medium text-stone-700 dark:text-stone-300">
                                {field.label}
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {field.options.map((opt) => {
                                  const active = rawVal === opt;
                                  return (
                                    <button
                                      key={opt}
                                      type="button"
                                      aria-pressed={active}
                                      onClick={() =>
                                        updateDimensionDetail(
                                          dimId,
                                          field.key,
                                          active ? '' : opt
                                        )
                                      }
                                      className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                                        active
                                          ? 'bg-emerald-700 border-emerald-700 text-white dark:bg-emerald-500 dark:border-emerald-400 dark:text-stone-950 font-medium'
                                          : 'bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100 dark:bg-stone-900/60 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800'
                                      }`}
                                    >
                                      {opt}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        }

                        if (field.type === 'multi' && field.options) {
                          const list = Array.isArray(rawVal) ? rawVal : [];
                          return (
                            <div key={field.key} className="space-y-2">
                              <p className="text-xs font-medium text-stone-700 dark:text-stone-300">
                                {field.label}
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {field.options.map((opt) => {
                                  const active = list.includes(opt);
                                  return (
                                    <button
                                      key={opt}
                                      type="button"
                                      aria-pressed={active}
                                      onClick={() =>
                                        toggleMultiOption(dimId, field.key, opt)
                                      }
                                      className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                                        active
                                          ? 'bg-stone-900 border-stone-900 text-white dark:bg-stone-100 dark:border-stone-100 dark:text-stone-900 font-medium'
                                          : 'bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100 dark:bg-stone-900/60 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800'
                                      }`}
                                    >
                                      {opt}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div key={field.key} className="space-y-1.5">
                            <label
                              htmlFor={`${dimId}-${field.key}`}
                              className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                            >
                              {field.label}
                            </label>
                            <textarea
                              id={`${dimId}-${field.key}`}
                              rows={2}
                              value={typeof rawVal === 'string' ? rawVal : ''}
                              placeholder={field.placeholder}
                              onChange={(e) =>
                                updateDimensionDetail(dimId, field.key, e.target.value)
                              }
                              className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-3 py-2 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400"
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        {dailyError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-800 dark:text-rose-200"
          >
            {dailyError}
          </div>
        )}

        {dailyFeedback && (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm text-emerald-900 dark:text-emerald-200 flex items-center gap-2"
          >
            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{dailyFeedback}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white dark:bg-[#1A1B18] border border-stone-200 dark:border-stone-800 p-4 sm:p-5">
          <button
            type="button"
            onClick={handleClearDailyDraft}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-stone-200 dark:border-stone-700 text-sm font-medium text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Limpar edição atual</span>
          </button>

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 dark:bg-emerald-500 dark:text-stone-950 dark:hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Check className="w-4 h-4" aria-hidden="true" />
            <span>
              {isExistingDaily
                ? 'Atualizar registro do dia'
                : 'Salvar registro diário'}
            </span>
          </button>
        </div>
      </form>

      {/* Quick Medications for Selected Date (only shown if active meds exist and not hidden) */}
      {activeMedications.length > 0 && !hideSensitive && (
        <section className="rounded-2xl bg-white dark:bg-[#1A1B18] border border-stone-200 dark:border-stone-800 p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Pill className="w-4 h-4 text-stone-500 dark:text-stone-400" aria-hidden="true" />
            <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
              Medicações nesta data ({formatDateBR(selectedDate)})
            </h2>
          </div>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Atalho opcional para registrar o uso do dia diretamente aqui.
          </p>
          <div className="divide-y divide-stone-100 dark:divide-stone-800/80">
            {activeMedications.map((med) => {
              const existingLog = logsForSelectedDate.find(
                (l) => l.medicationId === med.id
              );
              return (
                <div
                  key={med.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-medium text-stone-900 dark:text-stone-100">
                      {med.name}
                      {med.dose ? ` · ${med.dose}` : ''}
                    </p>
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      {med.frequency || 'Frequência livre'}
                      {existingLog
                        ? ` · Registrado: ${MEDICATION_STATUS_LABELS[existingLog.status]}`
                        : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_MED_STATUSES.map((st) => {
                      const active = existingLog?.status === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={async () => {
                            const saved = await onSaveMedicationLog({
                              id: existingLog?.id,
                              medicationId: med.id,
                              date: selectedDate,
                              status: st,
                            });
                            if (!saved) {
                              setQuickMedError('Não foi possível confirmar o registro de uso. Confira o aviso de armazenamento.');
                              return;
                            }
                            setQuickMedError(null);
                            setQuickMedFeedback(
                              `${med.name}: ${MEDICATION_STATUS_LABELS[st]} registrado.`
                            );
                          }}
                          className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                            active
                              ? 'bg-emerald-700 border-emerald-700 text-white dark:bg-emerald-500 dark:border-emerald-400 dark:text-stone-950 font-medium'
                              : 'bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100 dark:bg-stone-900/60 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800'
                          }`}
                        >
                          {MEDICATION_STATUS_LABELS[st]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          {quickMedError && (
            <p role="alert" className="text-xs text-rose-700 dark:text-rose-300 pt-1">
              {quickMedError}
            </p>
          )}
          {quickMedFeedback && (
            <p
              role="status"
              className="text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5 pt-1"
            >
              <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{quickMedFeedback}</span>
            </p>
          )}
        </section>
      )}

      {/* Quick Inline Note into Caderno */}
      {!hideSensitive && (
      <section className="rounded-2xl bg-white dark:bg-[#1A1B18] border border-stone-200 dark:border-stone-800 p-5 sm:p-6">
        <button
          type="button"
          aria-expanded={quickNoteOpen}
          onClick={() => setQuickNoteOpen((v) => !v)}
          className="w-full min-h-[44px] flex items-center justify-between text-left cursor-pointer"
        >
          <span className="flex items-center gap-2 text-sm font-semibold text-stone-900 dark:text-stone-100">
            <StickyNote className="w-4 h-4 text-stone-500 dark:text-stone-400" aria-hidden="true" />
            <span>Adicionar anotação rápida no Caderno para {formatDateBR(selectedDate)}</span>
          </span>
          {quickNoteOpen ? (
            <ChevronUp className="w-4 h-4 text-stone-500" />
          ) : (
            <ChevronDown className="w-4 h-4 text-stone-500" />
          )}
        </button>

        {quickNoteOpen && (
          <div className="mt-4 space-y-3">
            <textarea
              rows={3}
              value={quickNoteText}
              onChange={(e) => {
                setQuickNoteText(e.target.value);
                setQuickNoteFeedback(null);
              }}
              placeholder="Escreva uma nota livre vinculada a esta data sem sair do registro..."
              className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-3 py-2 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400"
            />
            {quickNoteError && (
              <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">
                {quickNoteError}
              </p>
            )}
            {quickNoteFeedback && (
              <p className="text-xs text-emerald-800 dark:text-emerald-300">
                {quickNoteFeedback}
              </p>
            )}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleSaveQuickNote}
                disabled={!quickNoteText.trim()}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 text-sm font-medium disabled:opacity-40 cursor-pointer"
              >
                Salvar anotação no Caderno
              </button>
            </div>
          </div>
        )}
      </section>
      )}

      {/* Independent optional menstrual cycle module */}
      {modules.menstrualCycle && (
        <section className="rounded-2xl bg-white dark:bg-[#1A1B18] border border-stone-200 dark:border-stone-800 p-5 sm:p-8 space-y-6">
          <div className="border-b border-stone-100 dark:border-stone-800 pb-4">
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Módulo opcional independente · Salvo separadamente do registro diário
            </p>
            <h2 className="mt-1 text-xl font-semibold text-stone-900 dark:text-stone-50">
              Ciclo menstrual — {formatDateBR(selectedDate)}
            </h2>
            <p className="mt-1.5 text-sm text-stone-600 dark:text-stone-400">
              Preencha apenas os campos que fizerem sentido. Dados informados ficam apenas
              no navegador e são incluídos no backup JSON e no CSV do ciclo.
            </p>
          </div>

          {cycleSummary.totalEntries > 0 && (
            <div className="rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200/80 dark:border-stone-800 p-4 space-y-2">
              <p className="text-xs font-semibold text-stone-800 dark:text-stone-200">
                Resumo descritivo do ciclo ({cycleSummary.totalEntries} registros)
              </p>
              <div className="text-xs text-stone-600 dark:text-stone-300 space-y-1">
                <p>
                  Inícios informados:{' '}
                  <span className="font-mono-tabular font-medium">
                    {cycleSummary.startDates.length > 0
                      ? cycleSummary.startDates.map(formatDateBR).join(', ')
                      : 'nenhum início registrado'}
                  </span>
                </p>
                {cycleSummary.intervalsDays.length > 0 && (
                  <p>
                    Intervalos observados entre inícios:{' '}
                    <span className="font-mono-tabular font-medium">
                      {cycleSummary.intervalsDays
                        .map(
                          (item) =>
                            `${item.days} dias (${formatDateShortBR(item.from)}–${formatDateShortBR(item.to)})`
                        )
                        .join(' · ')}
                    </span>
                  </p>
                )}
                {cycleSummary.bleedingDurations.length > 0 && (
                  <p>
                    Durações de sangramento informadas:{' '}
                    <span className="font-mono-tabular font-medium">
                      {cycleSummary.bleedingDurations
                        .map(
                          (item) =>
                            `${item.days} dias (${formatDateShortBR(item.start)}–${formatDateShortBR(item.end)})`
                        )
                        .join(' · ')}
                    </span>
                  </p>
                )}
              </div>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                Cálculos exclusivamente descritivos com base nas datas informadas; valores
                ausentes não são estimados e fases biológicas não são inferidas.
              </p>
            </div>
          )}

          <form onSubmit={handleSaveCycleSubmit} className="space-y-4">
            {CYCLE_FIELD_GROUPS.map((group) => {
              const open = Boolean(expandedCycleGroups[group.id]);
              return (
                <div
                  key={group.id}
                  className="rounded-xl border border-stone-200 dark:border-stone-800 overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() =>
                      setExpandedCycleGroups((prev) => ({
                        ...prev,
                        [group.id]: !prev[group.id],
                      }))
                    }
                    className="w-full min-h-[48px] px-4 py-3 bg-stone-50/70 dark:bg-stone-900/40 flex items-center justify-between text-left cursor-pointer"
                  >
                    <div>
                      <span className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                        {group.title}
                      </span>
                      {group.description && (
                        <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                          {group.description}
                        </p>
                      )}
                    </div>
                    {open ? (
                      <ChevronUp className="w-4 h-4 shrink-0 text-stone-500" />
                    ) : (
                      <ChevronDown className="w-4 h-4 shrink-0 text-stone-500" />
                    )}
                  </button>

                  {open && (
                    <div className="p-4 space-y-4 bg-white dark:bg-[#1A1B18]">
                      {group.fields.map((field) => {
                        const val = cycleDraft[field.key];
                        if (field.type === 'boolean') {
                          return (
                            <label
                              key={field.key}
                              className="flex items-center gap-3 min-h-[44px] cursor-pointer text-sm text-stone-800 dark:text-stone-200"
                            >
                              <input
                                type="checkbox"
                                checked={Boolean(val)}
                                onChange={(e) =>
                                  setCycleDraft((prev) => ({
                                    ...prev,
                                    [field.key]: e.target.checked,
                                  }))
                                }
                                className="w-5 h-5 rounded accent-emerald-700"
                              />
                              <span>{field.label}</span>
                            </label>
                          );
                        }

                        if (field.type === 'date') {
                          return (
                            <div key={field.key} className="space-y-1.5">
                              <label
                                htmlFor={`cycle-${field.key}`}
                                className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                              >
                                {field.label}
                              </label>
                              <input
                                id={`cycle-${field.key}`}
                                type="date"
                                max={today}
                                value={typeof val === 'string' ? val : ''}
                                onChange={(e) =>
                                  setCycleDraft((prev) => ({
                                    ...prev,
                                    [field.key]: e.target.value,
                                  }))
                                }
                                className="min-h-[44px] px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 text-sm font-mono-tabular text-stone-900 dark:text-stone-100"
                              />
                            </div>
                          );
                        }

                        if (field.type === 'single' && field.options) {
                          return (
                            <div key={field.key} className="space-y-2">
                              <p className="text-xs font-medium text-stone-700 dark:text-stone-300">
                                {field.label}
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {field.options.map((opt) => {
                                  const active = val === opt;
                                  return (
                                    <button
                                      key={opt}
                                      type="button"
                                      aria-pressed={active}
                                      onClick={() =>
                                        setCycleDraft((prev) => ({
                                          ...prev,
                                          [field.key]: active ? '' : opt,
                                        }))
                                      }
                                      className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                                        active
                                          ? 'bg-emerald-700 border-emerald-700 text-white dark:bg-emerald-500 dark:border-emerald-400 dark:text-stone-950 font-medium'
                                          : 'bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100 dark:bg-stone-900/60 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800'
                                      }`}
                                    >
                                      {opt}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        }

                        if (field.type === 'multi' && field.options) {
                          const list = Array.isArray(val) ? val : [];
                          return (
                            <div key={field.key} className="space-y-2">
                              <p className="text-xs font-medium text-stone-700 dark:text-stone-300">
                                {field.label}
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {field.options.map((opt) => {
                                  const active = list.includes(opt);
                                  return (
                                    <button
                                      key={opt}
                                      type="button"
                                      aria-pressed={active}
                                      onClick={() => {
                                        const next = active
                                          ? list.filter((i) => i !== opt)
                                          : [...list, opt];
                                        setCycleDraft((prev) => ({
                                          ...prev,
                                          [field.key]: next,
                                        }));
                                      }}
                                      className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                                        active
                                          ? 'bg-stone-900 border-stone-900 text-white dark:bg-stone-100 dark:border-stone-100 dark:text-stone-900 font-medium'
                                          : 'bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100 dark:bg-stone-900/60 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800'
                                      }`}
                                    >
                                      {opt}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div key={field.key} className="space-y-1.5">
                            <label
                              htmlFor={`cycle-${field.key}`}
                              className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                            >
                              {field.label}
                            </label>
                            <textarea
                              id={`cycle-${field.key}`}
                              rows={2}
                              value={typeof val === 'string' ? val : ''}
                              placeholder={field.placeholder}
                              onChange={(e) =>
                                setCycleDraft((prev) => ({
                                  ...prev,
                                  [field.key]: e.target.value,
                                }))
                              }
                              className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-3 py-2 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400"
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

            {cycleError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-800 dark:text-rose-200"
              >
                {cycleError}
              </div>
            )}

            {cycleFeedback && (
              <div
                role="status"
                className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm text-emerald-900 dark:text-emerald-200 flex items-center gap-2"
              >
                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{cycleFeedback}</span>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-stone-900 text-white text-sm font-medium hover:bg-stone-800 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>Salvar ciclo menstrual</span>
              </button>
            </div>
          </form>
        </section>
      )}

      <ConfirmDialog
        open={pendingDateChange !== null}
        title="Descartar alterações não salvas?"
        description="Você modificou respostas nesta data e ainda não salvou. Se trocar de data agora, essas edições serão descartadas."
        confirmLabel="Trocar de data e descartar"
        cancelLabel="Continuar editando"
        destructive
        onConfirm={() => {
          const target = pendingDateChange;
          setPendingDateChange(null);
          if (target) onSelectDate(target);
        }}
        onCancel={() => setPendingDateChange(null)}
      />
    </div>
  );
};
