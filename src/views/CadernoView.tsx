import { ArrowUpRight, Check, Eye, EyeOff, Pencil, Search, Trash2 } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EVENT_CATEGORY_LABELS } from '../domain/dimensions';
import type {
  EventCategory,
  EventEntry,
  ISODate,
  NoteEntry,
  ObservatorioStore,
  ScaleValue,
} from '../domain/types';
import { formatDateBR, getTodayISO } from '../lib/date';

interface CadernoViewProps {
  store: ObservatorioStore;
  activeTab: 'anotacoes' | 'acontecimentos';
  discreetMode?: boolean;
  onTabChange: (tab: 'anotacoes' | 'acontecimentos') => void;
  onSaveNote: (input: { id?: string; date: ISODate; content: string }) => Promise<boolean>;
  onDeleteNote: (id: string) => Promise<boolean>;
  onSaveEvent: (input: {
    id?: string;
    date: ISODate;
    title: string;
    category: EventCategory;
    intensity: ScaleValue | null;
    description?: string;
  }) => Promise<boolean>;
  onDeleteEvent: (id: string) => Promise<boolean>;
  onOpenDateInRegistrar: (date: ISODate) => void;
}

const CATEGORIES = Object.entries(EVENT_CATEGORY_LABELS) as Array<[EventCategory, string]>;
const INTENSITY_OPTIONS: ScaleValue[] = [1, 2, 3, 4, 5];

export const CadernoView: React.FC<CadernoViewProps> = ({
  store,
  activeTab,
  discreetMode = false,
  onTabChange,
  onSaveNote,
  onDeleteNote,
  onSaveEvent,
  onDeleteEvent,
  onOpenDateInRegistrar,
}) => {
  const today = getTodayISO();
  const [revealSensitive, setRevealSensitive] = useState(false);
  const hideSensitive = discreetMode && !revealSensitive;

  useEffect(() => {
    if (!discreetMode) {
      setRevealSensitive(false);
    }
  }, [discreetMode]);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<EventCategory | 'all'>('all');

  // Notes state
  const [editingNoteId, setEditingNoteId] = useState<string | undefined>(undefined);
  const [noteDate, setNoteDate] = useState<ISODate>(today);
  const [noteContent, setNoteContent] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const [noteFeedback, setNoteFeedback] = useState<string | null>(null);

  // Events state
  const [editingEventId, setEditingEventId] = useState<string | undefined>(undefined);
  const [eventDate, setEventDate] = useState<ISODate>(today);
  const [eventTitle, setEventTitle] = useState('');
  const [eventCategory, setEventCategory] = useState<EventCategory>('rotina');
  const [eventIntensity, setEventIntensity] = useState<ScaleValue | null>(null);
  const [eventDescription, setEventDescription] = useState('');
  const [eventError, setEventError] = useState<string | null>(null);
  const [eventFeedback, setEventFeedback] = useState<string | null>(null);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<{
    kind: 'note' | 'event';
    id: string;
    label: string;
  } | null>(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredNotes = useMemo(() => {
    const sorted = [...store.notes].sort(
      (a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt)
    );
    if (!normalizedQuery) return sorted;
    return sorted.filter(
      (n) =>
        n.content.toLowerCase().includes(normalizedQuery) ||
        formatDateBR(n.date).includes(normalizedQuery)
    );
  }, [store.notes, normalizedQuery]);

  const filteredEvents = useMemo(() => {
    const sorted = [...store.events].sort(
      (a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt)
    );
    return sorted.filter((ev) => {
      if (categoryFilter !== 'all' && ev.category !== categoryFilter) return false;
      if (!normalizedQuery) return true;
      return (
        ev.title.toLowerCase().includes(normalizedQuery) ||
        (ev.description ?? '').toLowerCase().includes(normalizedQuery) ||
        formatDateBR(ev.date).includes(normalizedQuery)
      );
    });
  }, [store.events, categoryFilter, normalizedQuery]);

  const resetNoteForm = () => {
    setEditingNoteId(undefined);
    setNoteDate(today);
    setNoteContent('');
    setNoteError(null);
  };

  const resetEventForm = () => {
    setEditingEventId(undefined);
    setEventDate(today);
    setEventTitle('');
    setEventCategory('rotina');
    setEventIntensity(null);
    setEventDescription('');
    setEventError(null);
  };

  const handleNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteDate || noteDate > today) {
      setNoteError('Informe uma data válida até hoje.');
      return;
    }
    if (!noteContent.trim()) {
      setNoteError('Escreva algum texto antes de salvar a anotação.');
      return;
    }
    const saved = await onSaveNote({
      id: editingNoteId,
      date: noteDate,
      content: noteContent.trim(),
    });
    if (!saved) {
      setNoteError('Não foi possível confirmar a gravação. O conteúdo foi mantido no formulário.');
      return;
    }
    setNoteError(null);
    setNoteFeedback(editingNoteId ? 'Anotação atualizada.' : 'Anotação salva.');
    resetNoteForm();
  };

  const handleEventSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventDate || eventDate > today) {
      setEventError('Informe uma data válida até hoje.');
      return;
    }
    if (!eventTitle.trim()) {
      setEventError('O título do acontecimento é obrigatório.');
      return;
    }
    const saved = await onSaveEvent({
      id: editingEventId,
      date: eventDate,
      title: eventTitle.trim(),
      category: eventCategory,
      intensity: eventIntensity,
      description: eventDescription.trim(),
    });
    if (!saved) {
      setEventError('Não foi possível confirmar a gravação. Os campos foram mantidos no formulário.');
      return;
    }
    setEventError(null);
    setEventFeedback(
      editingEventId ? 'Acontecimento atualizado.' : 'Acontecimento registrado.'
    );
    resetEventForm();
  };

  const loadNoteForEdit = (note: NoteEntry) => {
    setEditingNoteId(note.id);
    setNoteDate(note.date);
    setNoteContent(note.content);
    setNoteFeedback(null);
    setNoteError(null);
  };

  const loadEventForEdit = (ev: EventEntry) => {
    setEditingEventId(ev.id);
    setEventDate(ev.date);
    setEventTitle(ev.title);
    setEventCategory(ev.category);
    setEventIntensity(ev.intensity);
    setEventDescription(ev.description ?? '');
    setEventFeedback(null);
    setEventError(null);
  };

  return (
    <div className="space-y-6">
      {discreetMode && (
        <div className="rounded-xl bg-[#F2EFE8] dark:bg-[#1E201C] border border-stone-200 dark:border-stone-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <p className="text-stone-700 dark:text-stone-300 flex items-center gap-2">
            <EyeOff className="w-4 h-4 text-stone-500 shrink-0" aria-hidden="true" />
            <span>
              {hideSensitive
                ? 'Modo discreto ativo: textos de anotações e acontecimentos protegidos.'
                : 'Conteúdo do Caderno visível temporariamente.'}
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
                <span>Revelar registros</span>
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

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-stone-900 dark:text-stone-50">
            Caderno
          </h1>
          <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
            Anotações livres e acontecimentos datados, independentes do questionário diário.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Seções do Caderno"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-stone-200/70 dark:bg-stone-800/80 self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'anotacoes'}
            onClick={() => onTabChange('anotacoes')}
            className={`min-h-[40px] px-4 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'anotacoes'
                ? 'bg-white text-stone-900 dark:bg-[#1A1B18] dark:text-stone-50 shadow-xs'
                : 'text-stone-600 hover:text-stone-900 dark:text-stone-300 dark:hover:text-white'
            }`}
          >
            Anotações
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'acontecimentos'}
            onClick={() => onTabChange('acontecimentos')}
            className={`min-h-[40px] px-4 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'acontecimentos'
                ? 'bg-white text-stone-900 dark:bg-[#1A1B18] dark:text-stone-50 shadow-xs'
                : 'text-stone-600 hover:text-stone-900 dark:text-stone-300 dark:hover:text-white'
            }`}
          >
            Acontecimentos
          </button>
        </div>
      </div>

      {activeTab === 'anotacoes' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleNoteSubmit}
            className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#1A1B18] border border-stone-200 dark:border-stone-800 p-6 space-y-4"
          >
            <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
              {editingNoteId ? 'Editar anotação' : 'Nova anotação'}
            </h2>

            <div className="space-y-1.5">
              <label
                htmlFor="note-date"
                className="block text-xs font-medium text-stone-700 dark:text-stone-300"
              >
                Data
              </label>
              <input
                id="note-date"
                type="date"
                max={today}
                value={noteDate}
                onChange={(e) => setNoteDate(e.target.value)}
                className="min-h-[44px] w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 text-sm font-mono-tabular text-stone-900 dark:text-stone-100"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="note-content"
                className="block text-xs font-medium text-stone-700 dark:text-stone-300"
              >
                Texto livre
              </label>
              <textarea
                id="note-content"
                rows={6}
                value={noteContent}
                onChange={(e) => {
                  setNoteContent(e.target.value);
                  setNoteError(null);
                  setNoteFeedback(null);
                }}
                placeholder="Registre lembranças, percepções ou contexto sem precisar preencher escalas..."
                className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-3 py-2.5 text-sm leading-relaxed text-stone-900 dark:text-stone-100 placeholder:text-stone-400"
              />
            </div>

            {noteError && (
              <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">
                {noteError}
              </p>
            )}
            {noteFeedback && (
              <p
                role="status"
                className="text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{noteFeedback}</span>
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              {editingNoteId && (
                <button
                  type="button"
                  onClick={resetNoteForm}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-stone-200 dark:border-stone-700 text-sm font-medium text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                >
                  Cancelar
                </button>
              )}
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 dark:bg-emerald-500 dark:text-stone-950 dark:hover:bg-emerald-400 transition-colors cursor-pointer"
              >
                {editingNoteId ? 'Salvar alterações' : 'Salvar anotação'}
              </button>
            </div>
          </form>

          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#1A1B18] border border-stone-200 dark:border-stone-800 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
                Histórico de anotações ({filteredNotes.length})
              </h2>
              <div className="relative sm:w-64">
                <Search
                  className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar por texto ou data..."
                  aria-label="Buscar anotações"
                  className="min-h-[40px] w-full pl-9 pr-3 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 text-xs text-stone-900 dark:text-stone-100 placeholder:text-stone-400"
                />
              </div>
            </div>

            {filteredNotes.length === 0 ? (
              <p className="pt-2 text-sm text-stone-500 dark:text-stone-400">
                {store.notes.length === 0
                  ? 'Nenhuma anotação registrada ainda.'
                  : 'Nenhuma anotação encontrada para este filtro.'}
              </p>
            ) : (
              <div className="divide-y divide-stone-100 dark:divide-stone-800/80">
                {filteredNotes.map((note) => (
                  <article key={note.id} className="py-4 first:pt-2 last:pb-0">
                    <div className="flex items-start justify-between gap-4">
                      <p className="text-xs font-mono-tabular text-stone-500 dark:text-stone-400">
                        {formatDateBR(note.date)}
                      </p>
                      {!hideSensitive && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenDateInRegistrar(note.date)}
                          title="Abrir esta data no Registrar"
                          aria-label={`Abrir dia ${formatDateBR(note.date)} no Registrar`}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                        >
                          <ArrowUpRight className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => loadNoteForEdit(note)}
                          aria-label={`Editar anotação de ${formatDateBR(note.date)}`}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              kind: 'note',
                              id: note.id,
                              label: `anotação de ${formatDateBR(note.date)}`,
                            })
                          }
                          aria-label={`Excluir anotação de ${formatDateBR(note.date)}`}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      )}
                    </div>
                    {hideSensitive ? (
                      <p className="mt-1.5 text-xs italic text-stone-500 dark:text-stone-400">
                        Texto oculto pelo modo discreto.
                      </p>
                    ) : (
                      <p className="mt-1.5 text-sm leading-relaxed text-stone-800 dark:text-stone-200 whitespace-pre-wrap">
                        {note.content}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleEventSubmit}
            className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#1A1B18] border border-stone-200 dark:border-stone-800 p-6 space-y-4"
          >
            <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
              {editingEventId ? 'Editar acontecimento' : 'Novo acontecimento'}
            </h2>

            <div className="space-y-1.5">
              <label
                htmlFor="event-title"
                className="block text-xs font-medium text-stone-700 dark:text-stone-300"
              >
                Título (obrigatório)
              </label>
              <input
                id="event-title"
                type="text"
                value={eventTitle}
                onChange={(e) => {
                  setEventTitle(e.target.value);
                  setEventError(null);
                  setEventFeedback(null);
                }}
                placeholder="Ex.: Mudança na rotina, conversa importante..."
                className="min-h-[44px] w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="event-date"
                  className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                >
                  Data
                </label>
                <input
                  id="event-date"
                  type="date"
                  max={today}
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="min-h-[44px] w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 text-sm font-mono-tabular text-stone-900 dark:text-stone-100"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="event-category"
                  className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                >
                  Categoria
                </label>
                <select
                  id="event-category"
                  value={eventCategory}
                  onChange={(e) => setEventCategory(e.target.value as EventCategory)}
                  className="min-h-[44px] w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 text-sm text-stone-900 dark:text-stone-100"
                >
                  {CATEGORIES.map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-stone-700 dark:text-stone-300">
                Intensidade percebida
              </p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  aria-pressed={eventIntensity === null}
                  onClick={() => setEventIntensity(null)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                    eventIntensity === null
                      ? 'bg-stone-900 border-stone-900 text-white dark:bg-stone-100 dark:border-stone-100 dark:text-stone-900'
                      : 'bg-stone-50 border-stone-200 text-stone-700 dark:bg-stone-900/60 dark:border-stone-700 dark:text-stone-300'
                  }`}
                >
                  Não avaliada
                </button>
                {INTENSITY_OPTIONS.map((val) => {
                  const active = eventIntensity === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setEventIntensity(val)}
                      className={`min-h-[40px] min-w-[40px] px-3 py-1.5 rounded-lg border text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                        active
                          ? 'bg-emerald-700 border-emerald-700 text-white dark:bg-emerald-500 dark:border-emerald-400 dark:text-stone-950'
                          : 'bg-stone-50 border-stone-200 text-stone-700 dark:bg-stone-900/60 dark:border-stone-700 dark:text-stone-300'
                      }`}
                    >
                      {val}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="event-description"
                className="block text-xs font-medium text-stone-700 dark:text-stone-300"
              >
                Descrição (opcional)
              </label>
              <textarea
                id="event-description"
                rows={3}
                value={eventDescription}
                onChange={(e) => setEventDescription(e.target.value)}
                placeholder="Detalhes opcionais sobre o acontecimento..."
                className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-3 py-2 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400"
              />
            </div>

            {eventError && (
              <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">
                {eventError}
              </p>
            )}
            {eventFeedback && (
              <p
                role="status"
                className="text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{eventFeedback}</span>
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              {editingEventId && (
                <button
                  type="button"
                  onClick={resetEventForm}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-stone-200 dark:border-stone-700 text-sm font-medium text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                >
                  Cancelar
                </button>
              )}
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 dark:bg-emerald-500 dark:text-stone-950 dark:hover:bg-emerald-400 transition-colors cursor-pointer"
              >
                {editingEventId ? 'Salvar alterações' : 'Registrar acontecimento'}
              </button>
            </div>
          </form>

          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#1A1B18] border border-stone-200 dark:border-stone-800 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
                Histórico de acontecimentos ({filteredEvents.length})
              </h2>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 sm:w-44">
                  <Search
                    className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar..."
                    aria-label="Buscar acontecimentos"
                    className="min-h-[40px] w-full pl-9 pr-3 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 text-xs text-stone-900 dark:text-stone-100 placeholder:text-stone-400"
                  />
                </div>
                <select
                  value={categoryFilter}
                  onChange={(e) =>
                    setCategoryFilter(e.target.value as EventCategory | 'all')
                  }
                  aria-label="Filtrar por categoria"
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 text-xs text-stone-900 dark:text-stone-100"
                >
                  <option value="all">Todas as categorias</option>
                  {CATEGORIES.map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filteredEvents.length === 0 ? (
              <p className="pt-2 text-sm text-stone-500 dark:text-stone-400">
                {store.events.length === 0
                  ? 'Nenhum acontecimento registrado ainda.'
                  : 'Nenhum acontecimento encontrado para este filtro.'}
              </p>
            ) : (
              <div className="divide-y divide-stone-100 dark:divide-stone-800/80">
                {filteredEvents.map((ev) => (
                  <article key={ev.id} className="py-4 first:pt-2 last:pb-0">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-xs text-stone-500 dark:text-stone-400 font-mono-tabular">
                          {formatDateBR(ev.date)} · {EVENT_CATEGORY_LABELS[ev.category]} ·{' '}
                          {ev.intensity !== null
                            ? `Intensidade ${ev.intensity}/5`
                            : 'Intensidade não avaliada'}
                        </p>
                        <h3 className="mt-1 text-sm font-semibold text-stone-900 dark:text-stone-100">
                          {hideSensitive ? 'Acontecimento protegido (modo discreto)' : ev.title}
                        </h3>
                      </div>

                      {!hideSensitive && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onOpenDateInRegistrar(ev.date)}
                          title="Abrir esta data no Registrar"
                          aria-label={`Abrir dia ${formatDateBR(ev.date)} no Registrar`}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                        >
                          <ArrowUpRight className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => loadEventForEdit(ev)}
                          aria-label={`Editar acontecimento ${ev.title}`}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              kind: 'event',
                              id: ev.id,
                              label: `acontecimento "${ev.title}"`,
                            })
                          }
                          aria-label={`Excluir acontecimento ${ev.title}`}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      )}
                    </div>
                    {!hideSensitive && ev.description && (
                      <p className="mt-1.5 text-sm leading-relaxed text-stone-700 dark:text-stone-300 whitespace-pre-wrap">
                        {ev.description}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Excluir item?"
        description={
          deleteTarget
            ? `Tem certeza que deseja excluir ${deleteTarget.label}? Esta ação não pode ser desfeita.`
            : ''
        }
        confirmLabel="Excluir"
        cancelLabel="Cancelar"
        destructive
        onConfirm={async () => {
          if (!deleteTarget) return;
          if (deleteTarget.kind === 'note') {
            if (editingNoteId === deleteTarget.id) resetNoteForm();
            await onDeleteNote(deleteTarget.id);
          } else {
            if (editingEventId === deleteTarget.id) resetEventForm();
            await onDeleteEvent(deleteTarget.id);
          }
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
