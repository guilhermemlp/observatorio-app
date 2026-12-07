import { useCallback, useEffect, useRef, useState } from 'react';
import { getReferenceStatus } from '../domain/reference';
import type {
  CycleEntry,
  DailyEntry,
  DimensionId,
  EventEntry,
  ISODate,
  Medication,
  MedicationChange,
  MedicationFieldChange,
  MedicationLog,
  NoteEntry,
  ObservatorioStore,
} from '../domain/types';
import {
  buildPinnedReferenceFromCandidate,
  createEmptyStore,
} from '../domain/validation';
import { generateId, getTodayISO } from '../lib/date';
import {
  initializeObservatorioFromLegacy,
  loadObservatorioStore,
  saveObservatorioStore,
  type LegacyMigrationPrompt,
} from '../storage/database';

export function useLocalStore() {
  const [store, setStore] = useState<ObservatorioStore>(createEmptyStore);
  const [isLoaded, setIsLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [legacyMigration, setLegacyMigration] = useState<LegacyMigrationPrompt | null>(null);
  const [migrationError, setMigrationError] = useState<string | null>(null);
  const [migrationBusy, setMigrationBusy] = useState(false);
  const storeRef = useRef<ObservatorioStore>(store);
  const readyRef = useRef(false);
  const loadRequestRef = useRef(0);
  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());

  const loadStore = useCallback(async () => {
    const requestId = ++loadRequestRef.current;
    readyRef.current = false;
    setIsLoaded(false);
    setLoadError(null);
    setStorageError(null);
    setLegacyMigration(null);
    setMigrationError(null);

    try {
      const result = await loadObservatorioStore();
      if (requestId !== loadRequestRef.current) return;

      storeRef.current = result.store;
      setStore(result.store);
      setStorageError(result.warning ?? null);

      if (result.migration) {
        setLegacyMigration(result.migration);
        return;
      }

      readyRef.current = true;
      setIsLoaded(true);
    } catch (error) {
      if (requestId !== loadRequestRef.current) return;
      setLoadError(
        error instanceof Error
          ? error.message
          : 'Não foi possível validar os registros locais.'
      );
      setIsLoaded(false);
    }
  }, []);

  useEffect(() => {
    void loadStore();
    return () => {
      loadRequestRef.current += 1;
      readyRef.current = false;
    };
  }, [loadStore]);

  const resolveLegacyMigration = useCallback(
    async (selectedStore: ObservatorioStore | null): Promise<boolean> => {
      if (!legacyMigration || migrationBusy) return false;

      setMigrationBusy(true);
      setMigrationError(null);
      readyRef.current = false;

      try {
        const nextStore = selectedStore ?? createEmptyStore();
        const result = await initializeObservatorioFromLegacy(nextStore);
        storeRef.current = nextStore;
        setStore(nextStore);
        setStorageError(result.warning ?? null);
        setLegacyMigration(null);
        readyRef.current = true;
        setIsLoaded(true);
        return true;
      } catch (error) {
        setMigrationError(
          error instanceof Error
            ? error.message
            : 'Não foi possível inicializar o armazenamento do Observatório.'
        );
        return false;
      } finally {
        setMigrationBusy(false);
      }
    },
    [legacyMigration, migrationBusy]
  );

  const commitUpdate = useCallback(
    (updater: (prev: ObservatorioStore) => ObservatorioStore): Promise<boolean> => {
      const nextTask = writeQueueRef.current.then(async () => {
        if (!readyRef.current) {
          setStorageError('Os registros ainda não foram carregados. A alteração não foi aplicada.');
          return false;
        }

        try {
          const nextStore = updater(storeRef.current);
          const result = await saveObservatorioStore(nextStore);
          storeRef.current = nextStore;
          setStore(nextStore);
          setStorageError(result.warning ?? null);
          return true;
        } catch (error) {
          setStorageError(
            error instanceof Error
              ? error.message
              : 'Não foi possível confirmar a gravação dos registros.'
          );
          return false;
        }
      });

      writeQueueRef.current = nextTask.then(() => undefined);
      return nextTask;
    },
    []
  );

  const saveDailyEntry = useCallback(
    (entry: DailyEntry) =>
      commitUpdate((prev) => ({
        ...prev,
        dailyEntries: {
          ...prev.dailyEntries,
          [entry.date]: entry,
        },
      })),
    [commitUpdate]
  );

  const saveCycleEntry = useCallback(
    (entry: CycleEntry) =>
      commitUpdate((prev) => ({
        ...prev,
        cycleEntries: {
          ...prev.cycleEntries,
          [entry.date]: entry,
        },
      })),
    [commitUpdate]
  );

  const saveNote = useCallback(
    (input: { id?: string; date: ISODate; content: string }) =>
      commitUpdate((prev) => {
        const now = new Date().toISOString();
        if (input.id) {
          return {
            ...prev,
            notes: prev.notes.map((n) =>
              n.id === input.id
                ? { ...n, date: input.date, content: input.content, updatedAt: now }
                : n
            ),
          };
        }
        const created: NoteEntry = {
          id: generateId('nota'),
          date: input.date,
          content: input.content,
          createdAt: now,
          updatedAt: now,
        };
        return {
          ...prev,
          notes: [created, ...prev.notes],
        };
      }),
    [commitUpdate]
  );

  const deleteNote = useCallback(
    (id: string) =>
      commitUpdate((prev) => ({
        ...prev,
        notes: prev.notes.filter((n) => n.id !== id),
      })),
    [commitUpdate]
  );

  const saveEvent = useCallback(
    (input: {
      id?: string;
      date: ISODate;
      title: string;
      category: EventEntry['category'];
      intensity: EventEntry['intensity'];
      description?: string;
    }) =>
      commitUpdate((prev) => {
        const now = new Date().toISOString();
        if (input.id) {
          return {
            ...prev,
            events: prev.events.map((e) =>
              e.id === input.id
                ? {
                    ...e,
                    date: input.date,
                    title: input.title.trim(),
                    category: input.category,
                    intensity: input.intensity,
                    description: input.description?.trim() || undefined,
                    updatedAt: now,
                  }
                : e
            ),
          };
        }
        const created: EventEntry = {
          id: generateId('evento'),
          date: input.date,
          title: input.title.trim(),
          category: input.category,
          intensity: input.intensity,
          description: input.description?.trim() || undefined,
          createdAt: now,
          updatedAt: now,
        };
        return {
          ...prev,
          events: [created, ...prev.events],
        };
      }),
    [commitUpdate]
  );

  const deleteEvent = useCallback(
    (id: string) =>
      commitUpdate((prev) => ({
        ...prev,
        events: prev.events.filter((e) => e.id !== id),
      })),
    [commitUpdate]
  );

  const saveMedication = useCallback(
    (input: {
      id?: string;
      name: string;
      dose: string;
      frequency: string;
      startDate: ISODate;
      endDate?: ISODate;
      notes?: string;
    }) =>
      commitUpdate((prev) => {
        const now = new Date().toISOString();
        const today = getTodayISO();
        const trimmedName = input.name.trim();
        const trimmedDose = input.dose.trim();
        const trimmedFreq = input.frequency.trim();

        if (input.id) {
          const existing = prev.medications.find((m) => m.id === input.id);
          const fieldChanges: MedicationFieldChange[] = [];
          if (existing) {
            if (existing.name !== trimmedName) {
              fieldChanges.push({
                field: 'name',
                previousValue: existing.name,
                newValue: trimmedName,
              });
            }
            if (existing.dose !== trimmedDose) {
              fieldChanges.push({
                field: 'dose',
                previousValue: existing.dose,
                newValue: trimmedDose,
              });
            }
            if (existing.frequency !== trimmedFreq) {
              fieldChanges.push({
                field: 'frequency',
                previousValue: existing.frequency,
                newValue: trimmedFreq,
              });
            }
          }

          const newChangeRecord: MedicationChange[] =
            fieldChanges.length > 0
              ? [
                  {
                    id: generateId('medchg'),
                    medicationId: input.id,
                    date: today,
                    changedAt: now,
                    changes: fieldChanges,
                  },
                ]
              : [];

          return {
            ...prev,
            medications: prev.medications.map((m) =>
              m.id === input.id
                ? {
                    ...m,
                    name: trimmedName,
                    dose: trimmedDose,
                    frequency: trimmedFreq,
                    startDate: input.startDate,
                    endDate: input.endDate || undefined,
                    notes: input.notes?.trim() || undefined,
                    updatedAt: now,
                  }
                : m
            ),
            medicationChanges: [...newChangeRecord, ...prev.medicationChanges],
          };
        }

        const created: Medication = {
          id: generateId('med'),
          name: trimmedName,
          dose: trimmedDose,
          frequency: trimmedFreq,
          startDate: input.startDate,
          endDate: input.endDate || undefined,
          notes: input.notes?.trim() || undefined,
          archived: false,
          createdAt: now,
          updatedAt: now,
        };

        return {
          ...prev,
          medications: [created, ...prev.medications],
        };
      }),
    [commitUpdate]
  );

  const toggleArchiveMedication = useCallback(
    (id: string) =>
      commitUpdate((prev) => ({
        ...prev,
        medications: prev.medications.map((m) =>
          m.id === id
            ? { ...m, archived: !m.archived, updatedAt: new Date().toISOString() }
            : m
        ),
      })),
    [commitUpdate]
  );

  const saveMedicationLog = useCallback(
    (input: {
      id?: string;
      medicationId: string;
      date: ISODate;
      status: MedicationLog['status'];
      time?: string;
      notes?: string;
    }) =>
      commitUpdate((prev) => {
        const now = new Date().toISOString();
        if (input.id) {
          return {
            ...prev,
            medicationLogs: prev.medicationLogs.map((l) =>
              l.id === input.id
                ? {
                    ...l,
                    medicationId: input.medicationId,
                    date: input.date,
                    status: input.status,
                    time: input.time?.trim() || undefined,
                    notes: input.notes?.trim() || undefined,
                    updatedAt: now,
                  }
                : l
            ),
          };
        }
        const created: MedicationLog = {
          id: generateId('medlog'),
          medicationId: input.medicationId,
          date: input.date,
          status: input.status,
          time: input.time?.trim() || undefined,
          notes: input.notes?.trim() || undefined,
          createdAt: now,
          updatedAt: now,
        };
        return {
          ...prev,
          medicationLogs: [created, ...prev.medicationLogs],
        };
      }),
    [commitUpdate]
  );

  const deleteMedicationLog = useCallback(
    (id: string) =>
      commitUpdate((prev) => ({
        ...prev,
        medicationLogs: prev.medicationLogs.filter((l) => l.id !== id),
      })),
    [commitUpdate]
  );

  const pinReference = useCallback(
    (dimensionId: DimensionId) =>
      commitUpdate((prev) => {
        const status = getReferenceStatus(prev, dimensionId);
        const candidate = status.isPinned
          ? status.recalibrationCandidate
          : status.activeReference;
        if (!candidate) return prev;
        const existingVersions = prev.pinnedReferences[dimensionId] ?? [];
        const newVersion = buildPinnedReferenceFromCandidate(
          dimensionId,
          existingVersions,
          candidate
        );
        return {
          ...prev,
          pinnedReferences: {
            ...prev.pinnedReferences,
            [dimensionId]: [...existingVersions, newVersion],
          },
        };
      }),
    [commitUpdate]
  );

  const replaceStoreFromBackup = useCallback(
    (nextData: ObservatorioStore) => commitUpdate(() => nextData),
    [commitUpdate]
  );

  const clearAllData = useCallback(
    () => commitUpdate(() => createEmptyStore()),
    [commitUpdate]
  );

  return {
    store,
    isLoaded,
    loadError,
    retryLoad: loadStore,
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
  };
}
