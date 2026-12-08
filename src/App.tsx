import {
  Activity,
  BookOpen,
  ClipboardEdit,
  Home,
  SlidersHorizontal,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { BrandMark } from './components/BrandMark';
import { LegacyDataMigration } from './components/LegacyDataMigration';
import { ConfirmDialog } from './components/ConfirmDialog';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallBanner } from './components/PWAInstallButton';
import { buildSampleObservatorioStore } from './domain/demoData';
import { hasAnyUserData } from './domain/validation';
import type { ISODate, NavSection } from './domain/types';
import { useLocalStore } from './hooks/useLocalStore';
import { usePreferences } from './hooks/usePreferences';
import { getTodayISO } from './lib/date';
import { CadernoView } from './views/CadernoView';
import { EvolucaoView } from './views/EvolucaoView';
import { InicioView } from './views/InicioView';
import { MaisView } from './views/MaisView';
import { RegistrarView } from './views/RegistrarView';

const getSectionFromHash = (): NavSection => {
  const section = (window.location.hash.startsWith('#/') ? window.location.hash.slice(2) : window.location.hash.slice(1)) as NavSection;
  return ['inicio', 'registrar', 'evolucao', 'caderno', 'mais'].includes(section)
    ? section
    : 'inicio';
};

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'inicio', label: 'Início', icon: Home },
  { id: 'registrar', label: 'Registrar', icon: ClipboardEdit },
  { id: 'evolucao', label: 'Evolução', icon: Activity },
  { id: 'caderno', label: 'Caderno', icon: BookOpen },
  { id: 'mais', label: 'Mais', icon: SlidersHorizontal },
];

export default function App() {
  const {
    store,
    isLoaded,
    loadError,
    retryLoad,
    storageError,
    legacyMigration,
    migrationError,
    migrationBusy,
    resolveLegacyMigration,
    saveDailyEntry,
    saveCycleEntry,
    saveNote,
    deleteNote,
    saveEvent,
    deleteEvent,
    saveMedication,
    toggleArchiveMedication,
    saveMedicationLog,
    deleteMedicationLog,
    pinReference,
    replaceStoreFromBackup,
    clearAllData,
  } = useLocalStore();

  const { preferences, setTheme, toggleDiscreetMode, toggleModule } = usePreferences();
  const [activeSection, setActiveSection] = useState<NavSection>(() => getSectionFromHash());
  const [selectedDate, setSelectedDate] = useState<ISODate>(() => getTodayISO());
  const [cadernoTab, setCadernoTab] = useState<'anotacoes' | 'acontecimentos'>('anotacoes');
  const [registrarDirty, setRegistrarDirty] = useState(false);
  const [pendingNavAction, setPendingNavAction] = useState<(() => void) | null>(null);

  useEffect(() => {
    const syncSectionFromUrl = () => setActiveSection(getSectionFromHash());
    window.addEventListener('hashchange', syncSectionFromUrl);
    return () => window.removeEventListener('hashchange', syncSectionFromUrl);
  }, []);

  const today = getTodayISO();
  const isAlreadyRegisteringToday =
    activeSection === 'registrar' && selectedDate === today;

  useEffect(() => {
    if (!registrarDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [registrarDirty]);

  const runWithUnsavedGuard = (action: () => void) => {
    if (activeSection === 'registrar' && registrarDirty) {
      setPendingNavAction(() => action);
    } else {
      action();
    }
  };

  const openDateInRegistrar = (date: ISODate) => {
    if (activeSection === 'registrar' && selectedDate === date) return;
    runWithUnsavedGuard(() => {
      setSelectedDate(date);
      window.location.hash = '#/registrar';
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  const handleNavigate = (section: NavSection) => {
    if (section === activeSection) return;
    runWithUnsavedGuard(() => {
      window.location.hash = `#/${section}`;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  if (legacyMigration) {
    return (
      <div className="min-h-screen flex items-start justify-center bg-[#F7F5F0] px-4 py-6 text-stone-900 dark:bg-[#111210] dark:text-stone-100 sm:py-10">
        <main className="w-full">
          <LegacyDataMigration
            migration={legacyMigration}
            error={migrationError}
            busy={migrationBusy}
            onImport={(legacyStore) => void resolveLegacyMigration(legacyStore)}
            onStartFresh={() => void resolveLegacyMigration(null)}
          />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-dvh flex flex-col bg-[#F7F5F0] text-stone-900 dark:bg-[#111210] dark:text-stone-100">
      {/* Desktop & Mobile Top Bar (non-fixed on mobile to obey <=15% sticky cap) */}
      <header className="border-b border-stone-200/80 dark:border-stone-800/80 bg-[#FBF9F5]/90 dark:bg-[#1A1B18]/90 backdrop-blur-md md:sticky md:top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => handleNavigate('inicio')}
            className="flex items-center gap-2.5 text-lg font-semibold tracking-tight font-display text-stone-900 dark:text-stone-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BrandMark className="w-7 h-7 shrink-0" />
            <span>Observatório</span>
          </button>

          <nav
            aria-label="Navegação principal"
            className="hidden md:flex items-center gap-6"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`min-h-[40px] px-1 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-emerald-800 text-stone-950 dark:border-emerald-400 dark:text-white'
                      : 'border-transparent text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              disabled={isAlreadyRegisteringToday}
              onClick={() => openDateInRegistrar(today)}
              title={
                isAlreadyRegisteringToday
                  ? 'Você já está no registro de hoje'
                  : 'Abrir registro de hoje'
              }
              className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                isAlreadyRegisteringToday
                  ? 'bg-stone-200/80 text-stone-600 dark:bg-stone-800 dark:text-stone-400 cursor-default'
                  : 'bg-emerald-800 text-white hover:bg-emerald-900 dark:bg-emerald-500 dark:text-stone-950 dark:hover:bg-emerald-400 cursor-pointer'
              }`}
            >
              {isAlreadyRegisteringToday ? 'Hoje aberto' : 'Registrar hoje'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 md:pb-12">
        <PWAInstallBanner />
        {storageError && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-sm text-amber-900 dark:text-amber-200"
          >
            {storageError}
          </div>
        )}

        {loadError ? (
          <section
            role="alert"
            className="max-w-2xl mx-auto my-10 rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-[#1A1B18] p-6 sm:p-8 space-y-4"
          >
            <div className="w-11 h-11 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 flex items-center justify-center">
              <span aria-hidden="true" className="text-xl font-semibold">!</span>
            </div>
            <div>
              <h1 className="text-lg font-semibold text-stone-900 dark:text-stone-50">
                Não foi possível carregar seus registros
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
                Para evitar que seu histórico seja substituído por uma base vazia, a edição
                foi bloqueada. Seus dados originais não foram apagados.
              </p>
            </div>
            <p className="rounded-xl bg-stone-50 dark:bg-stone-900 p-3 text-xs leading-relaxed text-stone-600 dark:text-stone-300">
              {loadError}
            </p>
            <button
              type="button"
              onClick={() => void retryLoad()}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-medium dark:bg-emerald-500 dark:text-stone-950 dark:hover:bg-emerald-400"
            >
              Tentar carregar novamente
            </button>
          </section>
        ) : !isLoaded ? (
          <div
            className="space-y-4 py-4"
            aria-busy="true"
            aria-label="Carregando registros"
          >
            <div className="h-44 rounded-2xl bg-stone-200/70 dark:bg-stone-800/60 animate-pulse" />
            <div className="h-56 rounded-2xl bg-stone-200/70 dark:bg-stone-800/60 animate-pulse" />
          </div>
        ) : (
          <>
            {activeSection === 'inicio' && (
              <InicioView
                store={store}
                discreetMode={preferences.discreetMode}
                onNavigate={handleNavigate}
                onLoadDemo={async () => {
                  if (hasAnyUserData(store)) return;
                  await replaceStoreFromBackup(buildSampleObservatorioStore(today));
                }}
              />
            )}

            {activeSection === 'registrar' && (
              <RegistrarView
                store={store}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                modules={preferences.modules}
                discreetMode={preferences.discreetMode}
                onSaveDaily={saveDailyEntry}
                onSaveCycle={saveCycleEntry}
                onSaveNote={saveNote}
                onSaveMedicationLog={saveMedicationLog}
                onDirtyChange={setRegistrarDirty}
              />
            )}

            {activeSection === 'evolucao' && (
              <EvolucaoView
                store={store}
                modules={preferences.modules}
                discreetMode={preferences.discreetMode}
                onPinReference={pinReference}
                onOpenDateInRegistrar={openDateInRegistrar}
              />
            )}

            {activeSection === 'caderno' && (
              <CadernoView
                store={store}
                activeTab={cadernoTab}
                discreetMode={preferences.discreetMode}
                onTabChange={setCadernoTab}
                onSaveNote={saveNote}
                onDeleteNote={deleteNote}
                onSaveEvent={saveEvent}
                onDeleteEvent={deleteEvent}
                onOpenDateInRegistrar={openDateInRegistrar}
              />
            )}

            {activeSection === 'mais' && (
              <MaisView
                store={store}
                theme={preferences.theme}
                discreetMode={preferences.discreetMode}
                modules={preferences.modules}
                onSetTheme={setTheme}
                onToggleDiscreetMode={toggleDiscreetMode}
                onToggleModule={toggleModule}
                onSaveMedication={saveMedication}
                onToggleArchiveMedication={toggleArchiveMedication}
                onSaveMedicationLog={saveMedicationLog}
                onDeleteMedicationLog={deleteMedicationLog}
                onRestoreBackup={replaceStoreFromBackup}
                onClearAllData={clearAllData}
              />
            )}
          </>
        )}
      </main>

      <footer className="hidden md:block border-t border-stone-200/70 dark:border-stone-800/70 py-6">
        <div className="max-w-6xl mx-auto px-6 flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
          <span>
            Observatório — acompanhar sem transformar cada variação em uma conclusão.
          </span>
          <span>Dados locais no navegador</span>
        </div>
      </footer>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navegação móvel"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-[calc(4rem+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] bg-[#FBF9F5]/95 dark:bg-[#1A1B18]/95 backdrop-blur-md border-t border-stone-200 dark:border-stone-800 grid grid-cols-5 items-center"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeSection === item.id;
          const IconComponent = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                active
                  ? 'text-emerald-800 dark:text-emerald-400 font-semibold'
                  : 'text-stone-500 dark:text-stone-400'
              }`}
            >
              <IconComponent className="w-5 h-5" aria-hidden="true" />
              <span className="text-[11px] leading-none whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      <OfflineIndicator />

      <ConfirmDialog
        open={pendingNavAction !== null}
        title="Descartar alterações não salvas?"
        description="Você modificou respostas nesta data e ainda não salvou. Se sair agora, essas edições serão descartadas."
        confirmLabel="Sair e descartar"
        cancelLabel="Continuar editando"
        destructive
        onConfirm={() => {
          const nextAction = pendingNavAction;
          setPendingNavAction(null);
          setRegistrarDirty(false);
          if (nextAction) nextAction();
        }}
        onCancel={() => setPendingNavAction(null)}
      />
    </div>
  );
}
