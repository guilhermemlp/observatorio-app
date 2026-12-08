import {
  Archive,
  ArchiveRestore,
  Check,
  Download,
  Eye,
  EyeOff,
  Moon,
  Pencil,
  Sparkles,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { buildSampleObservatorioStore } from '../domain/demoData';
import {
  getMedicationLifecycleStatus,
  isMedicationActiveOnDate,
  isMedicationDateWithinRecordedPeriod,
} from '../domain/medications';
import { MEDICATION_STATUS_LABELS } from '../domain/dimensions';
import type {
  ISODate,
  Medication,
  MedicationLog,
  MedicationLogStatus,
  ObservatorioStore,
  OptionalModulesConfig,
  ThemeMode,
} from '../domain/types';
import {
  hasAnyUserData,
  type BackupValidationResult,
  validateBackupPayload,
} from '../domain/validation';
import { formatDateBR, getTodayISO } from '../lib/date';
import {
  buildBackupJson,
  buildCycleCsv,
  buildDailyEntriesCsv,
  triggerFileDownload,
} from '../lib/exports';

interface MaisViewProps {
  store: ObservatorioStore;
  theme: ThemeMode;
  discreetMode: boolean;
  modules: OptionalModulesConfig;
  onSetTheme: (theme: ThemeMode) => void;
  onToggleDiscreetMode: () => void;
  onToggleModule: (key: keyof OptionalModulesConfig) => void;
  onSaveMedication: (input: {
    id?: string;
    name: string;
    dose: string;
    frequency: string;
    startDate: ISODate;
    endDate?: ISODate;
    notes?: string;
  }) => Promise<boolean>;
  onToggleArchiveMedication: (id: string) => Promise<boolean>;
  onSaveMedicationLog: (input: {
    id?: string;
    medicationId: string;
    date: ISODate;
    status: MedicationLogStatus;
    time?: string;
    notes?: string;
  }) => Promise<boolean>;
  onDeleteMedicationLog: (id: string) => Promise<boolean>;
  onRestoreBackup: (data: ObservatorioStore) => Promise<boolean>;
  onClearAllData: () => Promise<boolean>;
}

const MAX_BACKUP_FILE_SIZE_BYTES = 25 * 1024 * 1024;

const MEDICATION_STATUS_OPTIONS = Object.entries(MEDICATION_STATUS_LABELS) as Array<
  [MedicationLogStatus, string]
>;

export const MaisView: React.FC<MaisViewProps> = ({
  store,
  theme,
  discreetMode,
  modules,
  onSetTheme,
  onToggleDiscreetMode,
  onToggleModule,
  onSaveMedication,
  onToggleArchiveMedication,
  onSaveMedicationLog,
  onDeleteMedicationLog,
  onRestoreBackup,
  onClearAllData,
}) => {
  const today = getTodayISO();

  // Page sub-navigation & medication form state
  const [activeSectionTab, setActiveSectionTab] = useState<
    'preferencias' | 'medicacoes' | 'dados'
  >('preferencias');
  const [medTab, setMedTab] = useState<'cadastro' | 'uso' | 'alteracoes'>('cadastro');
  const [revealMeds, setRevealMeds] = useState(false);

  useEffect(() => {
    if (!discreetMode) {
      setRevealMeds(false);
    }
  }, [discreetMode]);

  const hideMeds = discreetMode && !revealMeds;
  const [editingMedId, setEditingMedId] = useState<string | undefined>(undefined);
  const [medName, setMedName] = useState('');
  const [medDose, setMedDose] = useState('');
  const [medFreq, setMedFreq] = useState('');
  const [medStart, setMedStart] = useState<ISODate>(today);
  const [medEnd, setMedEnd] = useState('');
  const [medNotes, setMedNotes] = useState('');
  const [medError, setMedError] = useState<string | null>(null);
  const [medFeedback, setMedFeedback] = useState<string | null>(null);
  const [showInactiveMeds, setShowInactiveMeds] = useState(false);

  // Medication log form state
  const [editingLogId, setEditingLogId] = useState<string | undefined>(undefined);
  const [logMedId, setLogMedId] = useState('');
  const [logDate, setLogDate] = useState<ISODate>(today);
  const [logStatus, setLogStatus] = useState<MedicationLogStatus>('as_prescribed');
  const [logTime, setLogTime] = useState('');
  const [logNotes, setLogNotes] = useState('');
  const [logError, setLogError] = useState<string | null>(null);
  const [logFeedback, setLogFeedback] = useState<string | null>(null);
  const [deleteLogTarget, setDeleteLogTarget] = useState<MedicationLog | null>(null);

  // Backup restore, demo & reset state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [restoreValidation, setRestoreValidation] =
    useState<BackupValidationResult | null>(null);
  const [restoreFeedback, setRestoreFeedback] = useState<string | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [confirmDemoOpen, setConfirmDemoOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const activeMedications = useMemo(
    () => store.medications.filter((med) => isMedicationActiveOnDate(med, today)),
    [store.medications, today]
  );
  const inactiveMedications = useMemo(
    () => store.medications.filter((med) => !isMedicationActiveOnDate(med, today)),
    [store.medications, today]
  );
  const defaultLogMedicationId =
    activeMedications[0]?.id ?? store.medications[0]?.id ?? '';
  const selectedLogMedication = store.medications.find(
    (med) => med.id === (logMedId || defaultLogMedicationId)
  );

  const medicationsById = useMemo(() => {
    const map: Record<string, Medication> = {};
    for (const m of store.medications) map[m.id] = m;
    return map;
  }, [store.medications]);

  const sortedLogs = useMemo(
    () =>
      [...store.medicationLogs].sort(
        (a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt)
      ),
    [store.medicationLogs]
  );

  const sortedChanges = useMemo(
    () =>
      [...store.medicationChanges].sort((a, b) =>
        b.changedAt.localeCompare(a.changedAt)
      ),
    [store.medicationChanges]
  );

  const totalLocalRecords =
    Object.keys(store.dailyEntries).length +
    store.notes.length +
    store.events.length +
    store.medications.length +
    store.medicationLogs.length +
    Object.keys(store.cycleEntries).length;

  const handleEditMedication = (med: Medication) => {
    setEditingMedId(med.id);
    setMedName(med.name);
    setMedDose(med.dose);
    setMedFreq(med.frequency);
    setMedStart(med.startDate);
    setMedEnd(med.endDate ?? '');
    setMedNotes(med.notes ?? '');
    setMedFeedback(null);
  };

  const resetMedForm = () => {
    setEditingMedId(undefined);
    setMedName('');
    setMedDose('');
    setMedFreq('');
    setMedStart(today);
    setMedEnd('');
    setMedNotes('');
    setMedError(null);
  };

  const handleSaveMedication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!medName.trim()) {
      setMedError('Informe o nome da medicação.');
      return;
    }
    if (!medStart || medStart > today) {
      setMedError('A data de início deve ser válida até hoje.');
      return;
    }
    if (medEnd && medEnd < medStart) {
      setMedError('A data de término não pode ser anterior ao início.');
      return;
    }
    const saved = await onSaveMedication({
      id: editingMedId,
      name: medName,
      dose: medDose,
      frequency: medFreq,
      startDate: medStart,
      endDate: medEnd || undefined,
      notes: medNotes,
    });
    if (!saved) {
      setMedError('Não foi possível confirmar a gravação. Os dados do cadastro foram mantidos.');
      return;
    }
    setMedError(null);
    setMedFeedback(
      editingMedId ? 'Cadastro atualizado.' : 'Medicação cadastrada.'
    );
    resetMedForm();
  };

  const resetLogForm = () => {
    setEditingLogId(undefined);
    setLogDate(today);
    setLogStatus('as_prescribed');
    setLogTime('');
    setLogNotes('');
    setLogError(null);
  };

  const handleSaveLog = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenMedId = logMedId || defaultLogMedicationId;
    if (!chosenMedId) {
      setLogError('Cadastre uma medicação antes de registrar o uso.');
      return;
    }
    if (!logDate || logDate > today) {
      setLogError('A data do registro não pode ser futura.');
      return;
    }
    const selectedMedication = store.medications.find((med) => med.id === chosenMedId);
    if (!selectedMedication) {
      setLogError('Selecione uma medicação cadastrada.');
      return;
    }
    if (!isMedicationDateWithinRecordedPeriod(selectedMedication, logDate)) {
      setLogError(
        logDate < selectedMedication.startDate
          ? 'A data do registro não pode ser anterior ao início informado no cadastro.'
          : 'A data do registro não pode ser posterior ao término informado no cadastro.'
      );
      return;
    }
    const saved = await onSaveMedicationLog({
      id: editingLogId,
      medicationId: chosenMedId,
      date: logDate,
      status: logStatus,
      time: logTime,
      notes: logNotes,
    });
    if (!saved) {
      setLogError('Não foi possível confirmar a gravação. Os campos do registro foram mantidos.');
      return;
    }
    setLogError(null);
    setLogFeedback(editingLogId ? 'Uso atualizado.' : 'Uso registrado.');
    resetLogForm();
  };

  const handleBackupFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoreFeedback(null);
    setRestoreError(null);
    if (file.size > MAX_BACKUP_FILE_SIZE_BYTES) {
      setRestoreValidation({
        valid: false,
        errors: ['O arquivo ultrapassa o limite de 25 MB. Verifique se selecionou um backup do Observatório e tente novamente.'],
      });
      e.target.value = '';
      return;
    }
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const result = validateBackupPayload(parsed);
      setRestoreValidation(result);
    } catch {
      setRestoreValidation({
        valid: false,
        errors: ['Não foi possível ler o arquivo como JSON válido.'],
      });
    } finally {
      e.target.value = '';
    }
  };

  const downloadRecoveryBackup = (reason: 'restauracao' | 'demonstracao' | 'limpeza') => {
    if (!hasAnyUserData(store)) return;
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    triggerFileDownload(
      `observatorio-backup-antes-de-${reason}-${timestamp}.json`,
      buildBackupJson(store),
      'application/json;charset=utf-8'
    );
  };

  const handleConfirmRestore = async () => {
    if (!restoreValidation?.valid || !restoreValidation.backup) return;
    downloadRecoveryBackup('restauracao');
    const saved = await onRestoreBackup(restoreValidation.backup.data);
    if (!saved) {
      setRestoreError('Não foi possível confirmar a restauração. Os dados anteriores foram mantidos; confira o aviso de armazenamento.');
      return;
    }
    setRestoreValidation(null);
    setRestoreError(null);
    setRestoreFeedback('Backup restaurado com sucesso. Os dados atuais foram substituídos.');
  };

  const handleLoadDemo = async () => {
    downloadRecoveryBackup('demonstracao');
    const demoStore = buildSampleObservatorioStore(today);
    const saved = await onRestoreBackup(demoStore);
    if (!saved) {
      setRestoreError('Não foi possível carregar os dados de demonstração porque o armazenamento não confirmou a gravação.');
      return;
    }
    setConfirmDemoOpen(false);
    setRestoreError(null);
    setRestoreFeedback(
      'Conjunto ilustrativo de 35 dias carregado. Você já pode explorar a área Evolução ou limpar tudo a qualquer momento.'
    );
  };

  const handleConfirmReset = async () => {
    downloadRecoveryBackup('limpeza');
    const saved = await onClearAllData();
    if (!saved) {
      setRestoreError('Não foi possível confirmar a limpeza. Nenhuma alteração foi aplicada.');
      return;
    }
    setConfirmResetOpen(false);
    setRestoreError(null);
    setRestoreFeedback('Todos os registros locais foram removidos deste navegador.');
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-stone-900 dark:text-stone-50">Mais</h1>
          <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
            Módulos opcionais, aparência, privacidade visual, medicações e gestão local dos
            seus dados.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Seções de Mais"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-stone-200/70 dark:bg-stone-800/80 self-start overflow-x-auto max-w-full"
        >
          {(
            [
              ['preferencias', 'Preferências'],
              ['medicacoes', 'Medicações'],
              ['dados', 'Dados e backup'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={activeSectionTab === key}
              onClick={() => setActiveSectionTab(key)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeSectionTab === key
                  ? 'bg-white text-stone-900 dark:bg-[#1A1B18] dark:text-stone-50 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900 dark:text-stone-300 dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Appearance & Optional Modules */}
      {activeSectionTab === 'preferencias' && (
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white dark:bg-[#1A1B18] border border-stone-200 dark:border-stone-800 p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
              Blocos do registro
            </h2>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              Os módulos opcionais começam desativados. Desativar um módulo apenas o
              oculta de novos registros; dados já salvos permanecem no histórico e nos
              backups.
            </p>
          </div>

          <div className="divide-y divide-stone-100 dark:divide-stone-800/80">
            {(
              [
                {
                  key: 'impulsivity',
                  title: 'Impulsividade e compulsividade',
                  desc: 'Diferencia vontades, dificuldade para resistir e comportamento realizado.',
                },
                {
                  key: 'recovery',
                  title: 'Recuperação',
                  desc: 'Acompanha vontades de consumo, contextos associados e estratégias.',
                },
                {
                  key: 'menstrualCycle',
                  title: 'Ciclo menstrual',
                  desc: 'Módulo independente salvo separadamente do check-in diário.',
                },
              ] as const
            ).map((item) => {
              const enabled = modules[item.key];
              return (
                <div
                  key={item.key}
                  className="py-3.5 flex items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-sm font-medium text-stone-900 dark:text-stone-100">
                      {item.title}
                    </p>
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      {item.desc}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    aria-label={item.title}
                    onClick={() => onToggleModule(item.key)}
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                      enabled
                        ? 'bg-emerald-700 dark:bg-emerald-500'
                        : 'bg-stone-300 dark:bg-stone-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                        enabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#1A1B18] border border-stone-200 dark:border-stone-800 p-6 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
                Aparência e discrição
              </h2>
              <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                Preferências de interface ficam salvas apenas neste navegador e não entram
                no backup JSON.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={theme === 'light'}
                onClick={() => onSetTheme('light')}
                className={`inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                  theme === 'light'
                    ? 'bg-stone-900 border-stone-900 text-white'
                    : 'bg-stone-50 border-stone-200 text-stone-700 dark:bg-stone-900/60 dark:border-stone-700 dark:text-stone-300'
                }`}
              >
                <Sun className="w-4 h-4" aria-hidden="true" />
                <span>Tema claro</span>
              </button>

              <button
                type="button"
                aria-pressed={theme === 'dark'}
                onClick={() => onSetTheme('dark')}
                className={`inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-emerald-500 border-emerald-400 text-stone-950'
                    : 'bg-stone-50 border-stone-200 text-stone-700 dark:bg-stone-900/60 dark:border-stone-700 dark:text-stone-300'
                }`}
              >
                <Moon className="w-4 h-4" aria-hidden="true" />
                <span>Tema escuro</span>
              </button>
            </div>

            <div className="pt-3 border-t border-stone-100 dark:border-stone-800/80 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                  <EyeOff className="w-4 h-4 text-stone-500" aria-hidden="true" />
                  <span>Modo discreto</span>
                </p>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Oculta referências, anotações, acontecimentos e medicações nas telas quando
                  usar o app perto de outras pessoas.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={discreetMode}
                aria-label="Modo discreto"
                onClick={onToggleDiscreetMode}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                  discreetMode
                    ? 'bg-emerald-700 dark:bg-emerald-500'
                    : 'bg-stone-300 dark:bg-stone-700'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                    discreetMode ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-stone-100 dark:border-stone-800/80 space-y-3">
            <p className="text-xs text-stone-600 dark:text-stone-400">
              Funcionamento offline: o cache armazena a interface do aplicativo, enquanto
              os registros ficam no banco local{' '}
              <code className="font-mono">observatorio-local</code> (IndexedDB). O cache
              não substitui backup.
            </p>
            <PWAInstallButton />
          </div>
        </div>
      </section>
      )}

      {/* Medications Section */}
      {activeSectionTab === 'medicacoes' && (
      <section className="rounded-2xl bg-white dark:bg-[#1A1B18] border border-stone-200 dark:border-stone-800 p-6 space-y-6">
        {hideMeds ? (
          <div className="py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
                Medicações protegidas pelo modo discreto
              </h2>
              <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400">
                Cadastros e histórico de uso ficam ocultos enquanto o modo discreto estiver
                ativo.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRevealMeds(true)}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-stone-300 dark:border-stone-700 text-sm font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors shrink-0 self-start sm:self-auto cursor-pointer"
            >
              <Eye className="w-4 h-4" aria-hidden="true" />
              <span>Revelar medicações</span>
            </button>
          </div>
        ) : (
        <>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
              Medicações
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-stone-500 dark:text-stone-400">
              Cadastro informativo para acompanhamento pessoal. Não substitui prescrição
              e não envia lembretes ou recomendações.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Seções de medicações"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-stone-100 dark:bg-stone-800 self-start"
          >
            {(
              [
                ['cadastro', 'Cadastro'],
                ['uso', 'Registrar uso'],
                ['alteracoes', 'Histórico'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={medTab === key}
                onClick={() => setMedTab(key)}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  medTab === key
                    ? 'bg-white text-stone-900 dark:bg-[#1A1B18] dark:text-stone-50 shadow-xs'
                    : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {medTab === 'cadastro' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleSaveMedication}
              className="lg:col-span-5 space-y-3 rounded-xl bg-stone-50/80 dark:bg-stone-900/50 border border-stone-200/80 dark:border-stone-800 p-4 sm:p-5"
            >
              <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                {editingMedId ? 'Editar cadastro' : 'Cadastrar medicação'}
              </h3>

              <div className="space-y-1">
                <label
                  htmlFor="med-name"
                  className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                >
                  Nome
                </label>
                <input
                  id="med-name"
                  type="text"
                  value={medName}
                  onChange={(e) => {
                    setMedName(e.target.value);
                    setMedError(null);
                  }}
                  placeholder="Ex.: Carbonato de lítio"
                  className="min-h-[44px] w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-sm text-stone-900 dark:text-stone-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="med-dose"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Dose
                  </label>
                  <input
                    id="med-dose"
                    type="text"
                    value={medDose}
                    onChange={(e) => setMedDose(e.target.value)}
                    placeholder="Ex.: 300 mg"
                    className="min-h-[44px] w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-sm text-stone-900 dark:text-stone-100"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="med-freq"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Horário / frequência
                  </label>
                  <input
                    id="med-freq"
                    type="text"
                    value={medFreq}
                    onChange={(e) => setMedFreq(e.target.value)}
                    placeholder="Ex.: 22h · 1x ao dia"
                    className="min-h-[44px] w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-sm text-stone-900 dark:text-stone-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="med-start"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Data de início
                  </label>
                  <input
                    id="med-start"
                    type="date"
                    max={today}
                    value={medStart}
                    onChange={(e) => setMedStart(e.target.value)}
                    className="min-h-[44px] w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-sm font-mono-tabular text-stone-900 dark:text-stone-100"
                  />
                  {selectedLogMedication && (
                    <p className="text-[11px] leading-relaxed text-stone-500 dark:text-stone-400">
                      Período cadastrado: {formatDateBR(selectedLogMedication.startDate)}
                      {selectedLogMedication.endDate
                        ? ` até ${formatDateBR(selectedLogMedication.endDate)}`
                        : ' em diante'}.
                    </p>
                  )}
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="med-end"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Término (opcional)
                  </label>
                  <input
                    id="med-end"
                    type="date"
                    value={medEnd}
                    onChange={(e) => setMedEnd(e.target.value)}
                    className="min-h-[44px] w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-sm font-mono-tabular text-stone-900 dark:text-stone-100"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="med-notes"
                  className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                >
                  Observações
                </label>
                <textarea
                  id="med-notes"
                  rows={2}
                  value={medNotes}
                  onChange={(e) => setMedNotes(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-sm text-stone-900 dark:text-stone-100"
                />
              </div>

              {medError && (
                <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">
                  {medError}
                </p>
              )}
              {medFeedback && (
                <p
                  role="status"
                  className="text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{medFeedback}</span>
                </p>
              )}

              <div className="flex justify-end gap-2 pt-1">
                {editingMedId && (
                  <button
                    type="button"
                    onClick={resetMedForm}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-300 cursor-pointer"
                  >
                    Cancelar
                  </button>
                )}
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 dark:bg-emerald-500 dark:text-stone-950 cursor-pointer"
                >
                  {editingMedId ? 'Salvar cadastro' : 'Adicionar'}
                </button>
              </div>
            </form>

            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                  Cadastros ativos ({activeMedications.length})
                </h3>
                {inactiveMedications.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowInactiveMeds((v) => !v)}
                    className="min-h-[40px] px-2 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    {showInactiveMeds
                      ? 'Ocultar outros cadastros'
                      : `Ver outros cadastros (${inactiveMedications.length})`}
                  </button>
                )}
              </div>

              {activeMedications.length === 0 ? (
                <p className="text-sm text-stone-500 dark:text-stone-400">
                  Nenhuma medicação ativa cadastrada.
                </p>
              ) : (
                <div className="divide-y divide-stone-100 dark:divide-stone-800/80">
                  {activeMedications.map((med) => (
                    <div
                      key={med.id}
                      className="py-3.5 flex items-start justify-between gap-4"
                    >
                      <div>
                        <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                          {med.name}
                          {med.dose ? ` · ${med.dose}` : ''}
                        </p>
                        <p className="text-xs text-stone-500 dark:text-stone-400">
                          {med.frequency || 'Frequência não informada'} · início{' '}
                          <span className="font-mono-tabular">
                            {formatDateBR(med.startDate)}
                          </span>
                          {med.endDate
                            ? ` · término ${formatDateBR(med.endDate)}`
                            : ''}
                        </p>
                        {med.notes && (
                          <p className="mt-1 text-xs text-stone-600 dark:text-stone-300">
                            {med.notes}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleEditMedication(med)}
                          aria-label={`Editar ${med.name}`}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleArchiveMedication(med.id)}
                          aria-label={`Arquivar ${med.name}`}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                        >
                          <Archive className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {showInactiveMeds && inactiveMedications.length > 0 && (
                <div className="pt-4 border-t border-stone-100 dark:border-stone-800/80 space-y-2">
                  <p className="text-xs font-semibold text-stone-500 dark:text-stone-400">
                    Outros cadastros (encerrados, arquivados ou com início futuro)
                  </p>
                  {inactiveMedications.map((med) => {
                    const lifecycle = getMedicationLifecycleStatus(med, today);
                    const statusLabel =
                      lifecycle === 'archived'
                        ? 'Arquivada'
                        : lifecycle === 'ended'
                        ? 'Encerrada'
                        : 'Início previsto';
                    return (
                      <div
                        key={med.id}
                        className="py-2 flex items-center justify-between gap-4 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-stone-700 dark:text-stone-200">
                            {med.name} {med.dose ? `· ${med.dose}` : ''}
                          </p>
                          <p className="mt-0.5 text-stone-500 dark:text-stone-400">
                            {statusLabel} · início {formatDateBR(med.startDate)}
                            {med.endDate ? ` · término ${formatDateBR(med.endDate)}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleEditMedication(med)}
                            aria-label={`Editar ${med.name}`}
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          {med.archived && (
                            <button
                              type="button"
                              onClick={() => onToggleArchiveMedication(med.id)}
                              aria-label={`Desarquivar ${med.name}`}
                              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                            >
                              <ArchiveRestore className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Desarquivar</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {medTab === 'uso' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleSaveLog}
              className="lg:col-span-5 space-y-3 rounded-xl bg-stone-50/80 dark:bg-stone-900/50 border border-stone-200/80 dark:border-stone-800 p-4 sm:p-5"
            >
              <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                {editingLogId ? 'Editar registro de uso' : 'Registrar ocorrência de uso'}
              </h3>

              <div className="space-y-1">
                <label
                  htmlFor="log-med"
                  className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                >
                  Medicação
                </label>
                <select
                  id="log-med"
                  value={logMedId || defaultLogMedicationId}
                  onChange={(e) => setLogMedId(e.target.value)}
                  className="min-h-[44px] w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-sm text-stone-900 dark:text-stone-100"
                >
                  {store.medications.length === 0 ? (
                    <option value="">Nenhuma medicação cadastrada</option>
                  ) : (
                    store.medications.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} {m.dose ? `(${m.dose})` : ''}
                        {getMedicationLifecycleStatus(m, today) === 'archived'
                          ? ' [Arquivada]'
                          : getMedicationLifecycleStatus(m, today) === 'ended'
                          ? ' [Encerrada]'
                          : getMedicationLifecycleStatus(m, today) === 'scheduled'
                          ? ' [Início futuro]'
                          : ''}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="log-date"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Data
                  </label>
                  <input
                    id="log-date"
                    type="date"
                    max={today}
                    value={logDate}
                    onChange={(e) => setLogDate(e.target.value)}
                    className="min-h-[44px] w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-sm font-mono-tabular text-stone-900 dark:text-stone-100"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="log-time"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Horário (opcional)
                  </label>
                  <input
                    id="log-time"
                    type="time"
                    value={logTime}
                    onChange={(e) => setLogTime(e.target.value)}
                    className="min-h-[44px] w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-sm font-mono-tabular text-stone-900 dark:text-stone-100"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-medium text-stone-700 dark:text-stone-300">
                  Situação
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {MEDICATION_STATUS_OPTIONS.map(([key, label]) => {
                    const active = logStatus === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setLogStatus(key)}
                        className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                          active
                            ? 'bg-emerald-700 border-emerald-700 text-white dark:bg-emerald-500 dark:border-emerald-400 dark:text-stone-950 font-medium'
                            : 'bg-white border-stone-200 text-stone-700 dark:bg-stone-900 dark:border-stone-700 dark:text-stone-300'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="log-notes"
                  className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                >
                  Observação (opcional)
                </label>
                <textarea
                  id="log-notes"
                  rows={2}
                  value={logNotes}
                  onChange={(e) => setLogNotes(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-sm text-stone-900 dark:text-stone-100"
                />
              </div>

              {logError && (
                <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">
                  {logError}
                </p>
              )}
              {logFeedback && (
                <p
                  role="status"
                  className="text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{logFeedback}</span>
                </p>
              )}

              <div className="flex justify-end gap-2 pt-1">
                {editingLogId && (
                  <button
                    type="button"
                    onClick={resetLogForm}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-300 cursor-pointer"
                  >
                    Cancelar
                  </button>
                )}
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 dark:bg-emerald-500 dark:text-stone-950 cursor-pointer"
                >
                  {editingLogId ? 'Atualizar uso' : 'Salvar uso'}
                </button>
              </div>
            </form>

            <div className="lg:col-span-7 space-y-3">
              <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                Registros de uso ({sortedLogs.length})
              </h3>
              {sortedLogs.length === 0 ? (
                <p className="text-sm text-stone-500 dark:text-stone-400">
                  Nenhum registro de uso lançado ainda.
                </p>
              ) : (
                <div className="divide-y divide-stone-100 dark:divide-stone-800/80">
                  {sortedLogs.map((log) => {
                    const med = medicationsById[log.medicationId];
                    return (
                      <div
                        key={log.id}
                        className="py-3 flex items-start justify-between gap-4"
                      >
                        <div>
                          <p className="text-xs font-mono-tabular text-stone-500 dark:text-stone-400">
                            {formatDateBR(log.date)}
                            {log.time ? ` · ${log.time}` : ''} ·{' '}
                            {MEDICATION_STATUS_LABELS[log.status]}
                          </p>
                          <p className="mt-0.5 text-sm font-medium text-stone-900 dark:text-stone-100">
                            {med?.name ?? 'Medicação'}
                            {med?.dose ? ` (${med.dose})` : ''}
                          </p>
                          {log.notes && (
                            <p className="mt-0.5 text-xs text-stone-600 dark:text-stone-300">
                              {log.notes}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingLogId(log.id);
                              setLogMedId(log.medicationId);
                              setLogDate(log.date);
                              setLogStatus(log.status);
                              setLogTime(log.time ?? '');
                              setLogNotes(log.notes ?? '');
                              setLogFeedback(null);
                            }}
                            aria-label="Editar registro de uso"
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteLogTarget(log)}
                            aria-label="Excluir registro de uso"
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {medTab === 'alteracoes' && (
          <div className="space-y-3">
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Registra automaticamente alterações de nome, dose ou frequência no cadastro.
              Documenta apenas a alteração cadastral; não comprova mudança efetiva no
              tratamento ou no uso.
            </p>
            {sortedChanges.length === 0 ? (
              <p className="text-sm text-stone-500 dark:text-stone-400">
                Nenhuma alteração de cadastro registrada até o momento.
              </p>
            ) : (
              <div className="divide-y divide-stone-100 dark:divide-stone-800/80">
                {sortedChanges.map((chg) => (
                  <div key={chg.id} className="py-3 text-xs space-y-1">
                    <p className="font-mono-tabular text-stone-500 dark:text-stone-400">
                      {formatDateBR(chg.date)} ·{' '}
                      <span className="font-sans font-semibold text-stone-900 dark:text-stone-100">
                        {medicationsById[chg.medicationId]?.name ?? 'Medicação'}
                      </span>
                    </p>
                    <ul className="text-stone-700 dark:text-stone-300 space-y-0.5">
                      {chg.changes.map((item, i) => (
                        <li key={i}>
                          {item.field === 'name'
                            ? 'Nome'
                            : item.field === 'dose'
                            ? 'Dose'
                            : 'Frequência'}
                          : {item.previousValue || '—'} → {item.newValue || '—'}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        </>
        )}
      </section>
      )}

      {/* Privacy & Backup / Export */}
      {activeSectionTab === 'dados' && (
      <section className="rounded-2xl bg-white dark:bg-[#1A1B18] border border-stone-200 dark:border-stone-800 p-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="max-w-3xl">
            <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
              Privacidade e seus dados
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
              Os registros ficam armazenados neste dispositivo e neste perfil de
              navegador (IndexedDB
              <code className="font-mono text-xs"> observatorio-humor-local-v2</code> e uma
              cópia alternativa no armazenamento do navegador). Cada dispositivo ou perfil
              de navegador mantém uma base independente: os dados de uma pessoa não são
              enviados para outro usuário nem sincronizados entre dispositivos. Não há conta
              ou identificação individual; quem abrir o app usando este mesmo perfil de
              navegador terá acesso à mesma base. O armazenamento local não é criptografado
              pelo aplicativo e limpar os dados do navegador pode apagá-los. Backups JSON e
              CSVs também são legíveis por quem acessar os arquivos — guarde-os em local
              seguro e não compartilhe backups com outras pessoas.
            </p>
            <div className="mt-4 rounded-xl bg-stone-50 dark:bg-stone-900/70 border border-stone-200/80 dark:border-stone-800 p-4">
              <h3 className="text-sm font-semibold text-stone-800 dark:text-stone-100">
                Conexões externas
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-stone-600 dark:text-stone-300">
                Para exibir a tipografia, o aplicativo solicita fontes ao Google Fonts.
                Também carrega o Cloudflare Web Analytics para métricas de acesso ao site.
                Esses serviços podem receber informações técnicas da conexão e da navegação,
                como endereço IP, navegador e páginas acessadas, conforme suas próprias
                políticas de privacidade. Na revisão do código de armazenamento, não
                identificamos envio dos registros pessoais (respostas, anotações,
                acontecimentos ou medicações) a esses serviços. Isso não significa que o
                aplicativo seja totalmente offline ou que a conexão externa não revele
                informações técnicas.
              </p>
            </div>
          </div>

          <div className="text-xs font-mono-tabular text-stone-500 dark:text-stone-400 shrink-0">
            {Object.keys(store.dailyEntries).length} dias · {store.notes.length} notas ·{' '}
            {store.events.length} acontec. · {Object.keys(store.cycleEntries).length}{' '}
            ciclo
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() =>
              triggerFileDownload(
                'observatorio-backup.json',
                buildBackupJson(store),
                'application/json;charset=utf-8'
              )
            }
            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 dark:bg-emerald-500 dark:text-stone-950 dark:hover:bg-emerald-400 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Exportar meus dados</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 text-sm font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Restaurar backup</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleBackupFilePick}
            className="hidden"
          />

          <button
            type="button"
            onClick={() =>
              triggerFileDownload(
                'observatorio-registros-diarios.csv',
                buildDailyEntriesCsv(store),
                'text/csv;charset=utf-8'
              )
            }
            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 text-sm font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>CSV registros diários</span>
          </button>

          <button
            type="button"
            onClick={() =>
              triggerFileDownload(
                'observatorio-ciclo-menstrual.csv',
                buildCycleCsv(store),
                'text/csv;charset=utf-8'
              )
            }
            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 text-sm font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>CSV ciclo menstrual</span>
          </button>
        </div>

        <div className="pt-4 border-t border-stone-100 dark:border-stone-800/80 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Os arquivos CSV usam ponto e vírgula (;) e UTF-8 com BOM. Para guardar o
            conjunto completo, utilize o backup JSON.
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (totalLocalRecords > 0) {
                  setConfirmDemoOpen(true);
                } else {
                  handleLoadDemo();
                }
              }}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Explorar com dados ilustrativos (35 dias)</span>
            </button>

            {totalLocalRecords > 0 && (
              <button
                type="button"
                onClick={() => setConfirmResetOpen(true)}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 text-xs font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Apagar todos os dados locais</span>
              </button>
            )}
          </div>
        </div>

        {restoreError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 p-4 text-sm text-rose-800 dark:text-rose-200"
          >
            {restoreError}
          </div>
        )}

        {restoreFeedback && (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 p-4 text-sm text-emerald-900 dark:text-emerald-200 flex items-center gap-2"
          >
            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{restoreFeedback}</span>
          </div>
        )}

        {restoreValidation && !restoreValidation.valid && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 p-4 space-y-1.5 text-sm text-rose-800 dark:text-rose-200"
          >
            <p className="font-semibold">Arquivo de backup inválido:</p>
            <ul className="list-disc list-inside text-xs space-y-0.5">
              {restoreValidation.errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        )}
      </section>
      )}

      <ConfirmDialog
        open={Boolean(restoreValidation?.valid && restoreValidation.summary)}
        title="Substituir dados atuais pelo backup?"
        description={
          restoreValidation?.summary
            ? `Arquivo válido (exportado em ${new Date(
                restoreValidation.summary.exportedAt
              ).toLocaleString('pt-BR')}). Contém: ${
                restoreValidation.summary.dailyEntriesCount
              } registros diários, ${restoreValidation.summary.notesCount} anotações, ${
                restoreValidation.summary.eventsCount
              } acontecimentos, ${restoreValidation.summary.medicationsCount} medicações, ${
                restoreValidation.summary.medicationLogsCount
              } usos, ${
                restoreValidation.summary.pinnedReferencesCount
              } versões de referência e ${
                restoreValidation.summary.cycleEntriesCount
              } registros de ciclo. A restauração substitui o conjunto atual e não mescla registros. Antes da substituição, será solicitado o download de uma cópia dos dados atuais.`
            : ''
        }
        confirmLabel={hasAnyUserData(store) ? 'Baixar cópia e substituir' : 'Confirmar e substituir'}
        cancelLabel="Cancelar"
        destructive
        onConfirm={handleConfirmRestore}
        onCancel={() => setRestoreValidation(null)}
      />

      <ConfirmDialog
        open={confirmDemoOpen}
        title="Substituir registros atuais por dados ilustrativos?"
        description="Carregar os 35 dias de demonstração substituirá seus dados atuais neste navegador. Antes disso, o Observatório solicitará ao navegador o download de uma cópia JSON dos registros atuais."
        confirmLabel="Carregar demonstração"
        cancelLabel="Cancelar"
        destructive
        onConfirm={handleLoadDemo}
        onCancel={() => setConfirmDemoOpen(false)}
      />

      <ConfirmDialog
        open={confirmResetOpen}
        title="Apagar todos os dados locais?"
        description="Esta ação apaga permanentemente todos os registros deste navegador. Antes da limpeza, o Observatório solicitará ao navegador o download de uma cópia JSON dos registros atuais."
        confirmLabel="Apagar tudo"
        cancelLabel="Cancelar"
        destructive
        onConfirm={handleConfirmReset}
        onCancel={() => setConfirmResetOpen(false)}
      />

      <ConfirmDialog
        open={deleteLogTarget !== null}
        title="Excluir registro de uso?"
        description="Tem certeza que deseja excluir este registro de uso de medicação?"
        confirmLabel="Excluir"
        cancelLabel="Cancelar"
        destructive
        onConfirm={async () => {
          if (deleteLogTarget) {
            if (editingLogId === deleteLogTarget.id) resetLogForm();
            await onDeleteMedicationLog(deleteLogTarget.id);
          }
          setDeleteLogTarget(null);
        }}
        onCancel={() => setDeleteLogTarget(null)}
      />
    </div>
  );
};
