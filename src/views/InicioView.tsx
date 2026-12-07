import {
  ArrowRight,
  CalendarCheck2,
  CheckCircle2,
  Info,
  Sparkles,
} from 'lucide-react';
import React, { useMemo } from 'react';
import { PWAInstallButton } from '../components/PWAInstallButton';
import {
  DEFAULT_DIMENSION_IDS,
  DIMENSIONS_BY_ID,
  hasAnyDailyAnswer,
  isDimensionAnswered,
} from '../domain/dimensions';
import { getReferenceStatus } from '../domain/reference';
import { hasAnyUserData } from '../domain/validation';
import type { NavSection, ObservatorioStore } from '../domain/types';
import { formatDateBR, formatDateLongBR, getTodayISO } from '../lib/date';

interface InicioViewProps {
  store: ObservatorioStore;
  discreetMode: boolean;
  onNavigate: (section: NavSection) => void;
  onLoadDemo?: () => Promise<void>;
}

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'Bom dia';
  if (hour >= 12 && hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

export const InicioView: React.FC<InicioViewProps> = ({
  store,
  discreetMode,
  onNavigate,
  onLoadDemo,
}) => {
  const today = getTodayISO();
  const todayEntry = store.dailyEntries[today];
  const isTodaySaved = hasAnyDailyAnswer(todayEntry);
  const greeting = getTimeGreeting();

  const todayAnsweredLabels = useMemo(() => {
    if (!todayEntry) return [];
    return DEFAULT_DIMENSION_IDS.filter((id) =>
      isDimensionAnswered(todayEntry.responses[id])
    ).map((id) => DIMENSIONS_BY_ID[id].title);
  }, [todayEntry]);

  const registeredDates = useMemo(
    () =>
      Object.keys(store.dailyEntries)
        .filter((d) => hasAnyDailyAnswer(store.dailyEntries[d]))
        .sort((a, b) => b.localeCompare(a)),
    [store.dailyEntries]
  );

  const totalDays = registeredDates.length;
  const mostRecentDate = registeredDates[0] ?? null;

  const refStatuses = DEFAULT_DIMENSION_IDS.map((dimId) => ({
    dim: DIMENSIONS_BY_ID[dimId],
    status: getReferenceStatus(store, dimId),
  }));

  const readyReferencesCount = refStatuses.filter(
    (item) => item.status.activeReference !== null
  ).length;

  const referenceHeadline =
    readyReferencesCount === DEFAULT_DIMENSION_IDS.length
      ? 'Referência completa'
      : readyReferencesCount > 0
      ? 'Parcialmente disponível'
      : totalDays > 0
      ? 'Em construção'
      : 'Aguardando início';

  return (
    <div className="space-y-8">
      {/* Calm Welcome Card */}
      <section className="rounded-3xl bg-white dark:bg-[#1A1B18] border border-stone-200/90 dark:border-stone-800 p-7 sm:p-9">
        <div>
          <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
            {greeting} · {formatDateLongBR(today)} · Armazenamento local
            {discreetMode ? ' · Modo discreto' : ''}
          </p>
          <h1 className="mt-3 text-2xl sm:text-3xl lg:text-[2rem] font-semibold tracking-tight leading-tight text-stone-900 dark:text-stone-50">
            Acompanhar o próprio ritmo com calma, um dia de cada vez
          </h1>
          <p className="mt-3 text-sm sm:text-base leading-relaxed text-stone-600 dark:text-stone-300 max-w-3xl">
            Um espaço silencioso para observar humor, energia, sono, cognição e contexto
            sem pressa de concluir nada. Responder um único bloco já conta quando fizer
            sentido.
          </p>
        </div>

        <div className="mt-7 pt-6 border-t border-stone-100 dark:border-stone-800/80 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3 text-sm">
            {isTodaySaved ? (
              <>
                <CheckCircle2
                  className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-medium text-stone-900 dark:text-stone-100">
                    Registro de hoje salvo
                  </p>
                  {!discreetMode && todayAnsweredLabels.length > 0 && (
                    <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                      {todayAnsweredLabels.join(' · ')}
                    </p>
                  )}
                </div>
              </>
            ) : (
              <>
                <CalendarCheck2
                  className="w-5 h-5 text-stone-400 dark:text-stone-500 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-medium text-stone-800 dark:text-stone-200">
                    Ainda sem registro salvo para hoje
                  </p>
                  <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                    Use o botão superior quando quiser anotar suas percepções do dia.
                  </p>
                </div>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!hasAnyUserData(store) && onLoadDemo && (
                <button
                  type="button"
                  onClick={onLoadDemo}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-stone-300 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Sparkles
                    className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  <span>Explorar com dados de exemplo</span>
                </button>
              )}
            <PWAInstallButton variant="secondary" />
          </div>
        </div>
      </section>

      {/* Panorama do Histórico */}
      <section className="rounded-3xl bg-[#F2EFE8] dark:bg-[#1E201C] border border-stone-200/90 dark:border-stone-800 overflow-hidden">
        {/* Gentle botanical horizon SVG motif */}
        <div className="relative min-h-[104px] sm:min-h-[116px] w-full overflow-hidden border-b border-stone-200/70 dark:border-stone-800/80 flex items-end">
          <svg
            viewBox="0 0 960 140"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <rect
              width="960"
              height="140"
              className="fill-[#EAE5DA] dark:fill-[#171915]"
            />
            <path
              d="M0 96 C170 54, 330 112, 510 74 C670 42, 810 82, 960 52 L960 140 L0 140 Z"
              className="fill-emerald-800/14 dark:fill-emerald-400/12"
            />
            <path
              d="M0 112 C200 84, 370 124, 580 94 C730 72, 850 100, 960 84 L960 140 L0 140 Z"
              className="fill-emerald-800/20 dark:fill-emerald-400/18"
            />
            <circle
              cx="790"
              cy="40"
              r="18"
              className="fill-amber-500/28 dark:fill-amber-300/20"
            />
          </svg>

          <div className="relative z-10 w-full px-6 sm:px-7 py-4 sm:py-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-600 dark:text-stone-400">
                Seu acompanhamento
              </p>
              <h2 className="mt-1 text-xl sm:text-2xl font-semibold tracking-tight font-display text-stone-900 dark:text-stone-50">
                Panorama do histórico
              </h2>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('evolucao')}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-2 text-sm font-medium text-emerald-900 dark:text-emerald-300 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Ver evolução</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-7 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-white dark:bg-[#1A1B18] border border-stone-200/90 dark:border-stone-800 p-5 sm:p-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-stone-500 dark:text-stone-400">
                Registros
              </p>
              <p className="mt-2.5 text-3xl font-semibold font-display tabular-nums text-stone-900 dark:text-stone-50">
                {totalDays}
              </p>
              <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                {totalDays === 1 ? 'dia com registro' : 'dias com registro'}
              </p>
            </div>

            <div className="rounded-2xl bg-white dark:bg-[#1A1B18] border border-stone-200/90 dark:border-stone-800 p-5 sm:p-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-stone-500 dark:text-stone-400">
                Último registro
              </p>
              <p className="mt-2.5 text-2xl sm:text-[1.75rem] font-semibold font-mono-tabular leading-tight text-stone-900 dark:text-stone-50">
                {mostRecentDate ? formatDateBR(mostRecentDate) : '—'}
              </p>
              <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                {mostRecentDate ? 'data mais recente salva' : 'nenhum registro ainda'}
              </p>
            </div>

            <div className="rounded-2xl bg-white dark:bg-[#1A1B18] border border-stone-200/90 dark:border-stone-800 p-5 sm:p-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-stone-500 dark:text-stone-400">
                Referência
              </p>
              <p className="mt-2.5 text-xl sm:text-2xl font-semibold leading-tight text-stone-900 dark:text-stone-50">
                {referenceHeadline}
              </p>
              <p className="mt-1.5 text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                {readyReferencesCount} de {DEFAULT_DIMENSION_IDS.length} dimensões com
                referência individual disponível
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-white/85 dark:bg-[#1A1B18] border border-stone-200/90 dark:border-stone-800 p-5 flex items-start gap-3.5">
            <div className="w-7 h-7 rounded-full bg-emerald-800/12 dark:bg-emerald-400/15 text-emerald-800 dark:text-emerald-300 flex items-center justify-center shrink-0 mt-0.5">
              <Info className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                O que observar ao longo do tempo
              </h3>
              <p className="mt-1 text-xs sm:text-sm leading-relaxed text-stone-600 dark:text-stone-400">
                O acompanhamento procura mudanças, continuidades e contextos. A ausência de
                registro não significa ausência de alterações, e uma referência individual
                não representa um estado ideal.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Individual References Overview */}
      {!discreetMode && (
        <section className="rounded-3xl bg-white dark:bg-[#1A1B18] border border-stone-200/90 dark:border-stone-800 p-7 sm:p-8">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
                Referências individuais
              </h2>
              <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
                Construídas a partir de uma janela de 28 dias com ao menos 14 observações
                válidas da própria pessoa.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('evolucao')}
              className="min-h-[44px] px-3 py-2 text-sm font-medium text-emerald-800 dark:text-emerald-300 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ver em Evolução
            </button>
          </div>

          <div className="mt-6 pt-5 border-t border-stone-100 dark:border-stone-800/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
            {refStatuses.map(({ dim, status }) => {
              const ref = status.activeReference;
              const observationsInBestWindow = 14 - status.neededForReference;
              const progressPct = ref
                ? 100
                : Math.min(100, Math.round((observationsInBestWindow / 14) * 100));

              return (
                <div key={dim.id} className="flex flex-col justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                      {dim.title}
                    </p>
                    <p className="mt-1 text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                      {ref
                        ? `${ref.totalObservations} obs. · ${formatDateBR(ref.windowStart)}`
: `${observationsInBestWindow} de 14 obs. na melhor janela de 28 dias`}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="h-1.5 w-full rounded-full bg-stone-200/80 dark:bg-stone-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-200 ${
                          ref
                            ? 'bg-emerald-700 dark:bg-emerald-400'
                            : 'bg-stone-500 dark:bg-stone-400'
                        }`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <p className="text-[11px] font-medium text-stone-700 dark:text-stone-300 tabular-nums">
                      {status.isPinned && status.latestPinned
                        ? `Fixada (v${status.latestPinned.version})`
                        : ref
                        ? 'Disponível para fixar'
                        : `Faltam ${status.neededForReference}`}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Calm Non-Clinical Principles Strip */}
      <section className="pt-2 border-t border-stone-200/80 dark:border-stone-800/80 grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
        <div>
          <h2 className="font-semibold text-stone-900 dark:text-stone-100">
            Ritmo próprio
          </h2>
          <p className="mt-1 text-xs sm:text-sm leading-relaxed text-stone-600 dark:text-stone-400">
            Dias sem preenchimento permanecem desconhecidos e não viram lacunas de culpa ou
            médias artificiais.
          </p>
        </div>

        <div>
          <h2 className="font-semibold text-stone-900 dark:text-stone-100">
            Privacidade local
          </h2>
          <p className="mt-1 text-xs sm:text-sm leading-relaxed text-stone-600 dark:text-stone-400">
            Seus registros permanecem apenas no navegador deste dispositivo, com backup
            manual em JSON ou CSV quando desejar.
          </p>
        </div>

        <div>
          <h2 className="font-semibold text-stone-900 dark:text-stone-100">
            Leitura descritiva
          </h2>
          <p className="mt-1 text-xs sm:text-sm leading-relaxed text-stone-600 dark:text-stone-400">
            Organiza observações para reflexão ou conversas com profissionais — não realiza
            diagnóstico nem orienta condutas médicas.
          </p>
        </div>
      </section>
    </div>
  );
};
