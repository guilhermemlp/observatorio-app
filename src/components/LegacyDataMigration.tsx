import React, { useMemo, useState } from 'react';
import { Download, ShieldAlert } from 'lucide-react';
import type { LegacyMigrationPrompt } from '../storage/database';
import { buildBackupJson, triggerFileDownload } from '../lib/exports';
import { formatDateBR } from '../lib/date';

interface LegacyDataMigrationProps {
  migration: LegacyMigrationPrompt;
  error?: string | null;
  busy?: boolean;
  onImport: (store: LegacyMigrationPrompt['candidates'][number]['store']) => void;
  onStartFresh: () => void;
}

export const LegacyDataMigration: React.FC<LegacyDataMigrationProps> = ({
  migration,
  error,
  busy = false,
  onImport,
  onStartFresh,
}) => {
  const [selectedId, setSelectedId] = useState(
    migration.candidates[0]?.id ?? ''
  );

  const selectedCandidate = useMemo(
    () =>
      migration.candidates.find((candidate) => candidate.id === selectedId) ??
      migration.candidates[0],
    [migration.candidates, selectedId]
  );

  const summary = selectedCandidate?.summary;

  return (
    <section
      aria-labelledby="legacy-migration-title"
      className="max-w-2xl mx-auto my-8 rounded-2xl border border-amber-300 dark:border-amber-800 bg-white dark:bg-[#1A1B18] p-6 sm:p-8 space-y-5"
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 shrink-0 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 flex items-center justify-center">
          <ShieldAlert className="w-5 h-5" aria-hidden="true" />
        </div>
        <div>
          <h1
            id="legacy-migration-title"
            className="text-lg font-semibold text-stone-900 dark:text-stone-50"
          >
            Encontramos dados antigos neste navegador
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
            Eles podem ser de uma versão anterior do Observatório ou de outro aplicativo
            que utilizou este mesmo endereço. Não conseguimos confirmar a origem.
            Por segurança, nada foi importado.
          </p>
        </div>
      </div>

      {migration.candidates.length > 1 && (
        <div className="space-y-1.5">
          <label
            htmlFor="legacy-candidate"
            className="block text-sm font-medium text-stone-800 dark:text-stone-200"
          >
            Conjunto de dados encontrado
          </label>
          <select
            id="legacy-candidate"
            value={selectedCandidate?.id ?? ''}
            onChange={(event) => setSelectedId(event.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 text-sm text-stone-900 dark:text-stone-100"
          >
            {migration.candidates.map((candidate, index) => (
              <option key={candidate.id} value={candidate.id}>
                Conjunto {index + 1} — {candidate.summary.dailyEntriesCount} registros diários
              </option>
            ))}
          </select>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Os conjuntos são diferentes. O aplicativo não os mescla automaticamente.
          </p>
        </div>
      )}

      {selectedCandidate && summary && (
        <div className="rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50/80 dark:bg-stone-900/60 p-4 space-y-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-stone-500 dark:text-stone-400">
              Origem não confirmada
            </p>
            <p className="mt-1 text-sm text-stone-800 dark:text-stone-200">
              {selectedCandidate.sourceLabels.join(' · ')}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <p className="text-xl font-semibold tabular-nums text-stone-900 dark:text-stone-50">
                {summary.dailyEntriesCount}
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400">registros diários</p>
            </div>
            <div>
              <p className="text-xl font-semibold tabular-nums text-stone-900 dark:text-stone-50">
                {summary.notesCount}
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400">anotações</p>
            </div>
            <div>
              <p className="text-xl font-semibold tabular-nums text-stone-900 dark:text-stone-50">
                {summary.eventsCount}
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400">acontecimentos</p>
            </div>
            <div>
              <p className="text-xl font-semibold tabular-nums text-stone-900 dark:text-stone-50">
                {summary.medicationsCount}
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400">medicações</p>
            </div>
            <div>
              <p className="text-xl font-semibold tabular-nums text-stone-900 dark:text-stone-50">
                {summary.medicationLogsCount}
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400">registros de uso</p>
            </div>
            <div>
              <p className="text-xl font-semibold tabular-nums text-stone-900 dark:text-stone-50">
                {summary.cycleEntriesCount}
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400">registros de ciclo</p>
            </div>
          </div>

          {(summary.firstDate || summary.lastDate) && (
            <p className="text-xs text-stone-600 dark:text-stone-300">
              Período encontrado:{' '}
              <span className="font-medium">
                {summary.firstDate ? formatDateBR(summary.firstDate) : '—'}
                {summary.lastDate && summary.lastDate !== summary.firstDate
                  ? ` a ${formatDateBR(summary.lastDate)}`
                  : ''}
              </span>
            </p>
          )}

          <button
            type="button"
            onClick={() =>
              triggerFileDownload(
                'observatorio-dados-legados.json',
                buildBackupJson(selectedCandidate.store),
                'application/json;charset=utf-8'
              )
            }
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-stone-300 dark:border-stone-700 px-3 py-2 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-white dark:hover:bg-stone-800"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Baixar uma cópia deste conjunto
          </button>
        </div>
      )}

      {migration.unreadableSources.length > 0 && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/30 p-3 space-y-1">
          <p className="text-xs font-semibold text-amber-900 dark:text-amber-200">
            Também encontramos fontes que não puderam ser validadas
          </p>
          <p className="text-xs leading-relaxed text-amber-800 dark:text-amber-300">
            {migration.unreadableSources.join(' · ')}. O conteúdo original não foi apagado
            nem será importado automaticamente.
          </p>
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}

      <div className="border-t border-stone-200 dark:border-stone-800 pt-4 space-y-3">
        <p className="text-xs leading-relaxed text-stone-600 dark:text-stone-400">
          Importar substitui a base nova pelo conjunto selecionado. Se preferir começar
          do zero, os dados antigos permanecerão intactos no armazenamento anterior
          deste navegador.
        </p>
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <button
            type="button"
            onClick={onStartFresh}
            disabled={busy}
            className="min-h-[44px] rounded-xl border border-stone-300 dark:border-stone-700 px-4 py-2 text-sm font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-900"
          >
            Começar com base vazia
          </button>
          <button
            type="button"
            disabled={!selectedCandidate || busy}
            onClick={() => {
              if (selectedCandidate) onImport(selectedCandidate.store);
            }}
            className="min-h-[44px] rounded-xl bg-emerald-800 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-900 disabled:opacity-40 dark:bg-emerald-500 dark:text-stone-950 dark:hover:bg-emerald-400"
          >
            Importar conjunto selecionado
          </button>
        </div>
      </div>
    </section>
  );
};
