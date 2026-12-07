import type { ObservatorioStore } from '../domain/types';
import { createEmptyStore, sanitizeStoreForLoad } from '../domain/validation';
import { createStorageEnvelope, unwrapStorageEnvelope } from './storageIdentity';

const DB_NAME = 'observatorio-humor-local-v2';
const DB_VERSION = 1;
const STORE_NAME = 'journal';
const RECORD_KEY = 'primary';

const LEGACY_DB_NAME = 'observatorio-local';
const LEGACY_LOCALSTORAGE_KEYS = [
  { key: 'observatorio:store:v1', label: 'Cópia local anterior principal' },
  { key: 'observatorio-local-mirror', label: 'Cópia local anterior alternativa' },
  { key: 'observatorio-store', label: 'Chave local de uma versão antiga' },
];
const MIRROR_STORAGE_KEY = 'observatorio-humor:store:v2';
const RECOVERY_STORAGE_PREFIX = 'observatorio-humor:recovery:v2:';
const FALLBACK_ACTIVE_KEY = 'observatorio-humor:storage:fallback-active:v2';

export interface LegacyStoreSummary {
  dailyEntriesCount: number;
  notesCount: number;
  eventsCount: number;
  medicationsCount: number;
  medicationLogsCount: number;
  medicationChangesCount: number;
  cycleEntriesCount: number;
  firstDate?: string;
  lastDate?: string;
}

export interface LegacyMigrationCandidate {
  id: string;
  sourceLabels: string[];
  store: ObservatorioStore;
  summary: LegacyStoreSummary;
}

export interface LegacyMigrationPrompt {
  candidates: LegacyMigrationCandidate[];
  unreadableSources: string[];
}

export interface StorageLoadResult {
  store: ObservatorioStore;
  warning?: string;
  migration?: LegacyMigrationPrompt;
}

export interface StorageSaveResult {
  backend: 'indexeddb' | 'localstorage';
  warning?: string;
}

interface LegacyCandidateDraft {
  sourceLabel: string;
  store: ObservatorioStore;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB indisponível neste navegador.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Falha ao abrir banco local.'));
    request.onblocked = () =>
      reject(new Error('O banco local está bloqueado por outra aba do aplicativo.'));
  });
}

function openExistingDatabase(name: string): Promise<IDBDatabase | null> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }

    const request = indexedDB.open(name);
    let creationAttempted = false;

    request.onupgradeneeded = () => {
      // Opening a missing legacy database must never create a new one.
      creationAttempted = true;
      request.transaction?.abort();
    };

    request.onsuccess = () => {
      if (creationAttempted) {
        request.result.close();
        resolve(null);
        return;
      }
      resolve(request.result);
    };

    request.onerror = () => {
      if (creationAttempted) {
        resolve(null);
        return;
      }
      reject(request.error ?? new Error('Falha ao abrir o banco local anterior.'));
    };
  });
}

function readFromIDB(db: IDBDatabase): Promise<unknown> {
  return new Promise((resolve, reject) => {
    if (!db.objectStoreNames.contains(STORE_NAME)) {
      resolve(undefined);
      return;
    }

    const tx = db.transaction(STORE_NAME, 'readonly');
    const os = tx.objectStore(STORE_NAME);
    const req = os.get(RECORD_KEY);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Falha ao ler dados locais.'));
    tx.onerror = () => reject(tx.error ?? new Error('Falha na leitura do banco local.'));
    tx.onabort = () => reject(tx.error ?? new Error('Leitura do banco local interrompida.'));
  });
}

function writeToIDB(db: IDBDatabase, payload: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const os = tx.objectStore(STORE_NAME);
    os.put(payload, RECORD_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Falha ao gravar no banco local.'));
    tx.onabort = () => reject(tx.error ?? new Error('Gravação local interrompida.'));
  });
}

function parseLegacyStore(raw: string): ObservatorioStore {
  const parsed: unknown = JSON.parse(raw);
  const candidate =
    parsed &&
    typeof parsed === 'object' &&
    'data' in parsed &&
    'format' in parsed &&
    parsed.format === 'observatorio-backup'
      ? parsed.data
      : parsed;

  return sanitizeStoreForLoad(candidate);
}

export function summarizeLegacyStore(store: ObservatorioStore): LegacyStoreSummary {
  const dates = [
    ...Object.keys(store.dailyEntries),
    ...Object.keys(store.cycleEntries),
  ].sort();

  return {
    dailyEntriesCount: Object.keys(store.dailyEntries).length,
    notesCount: store.notes.length,
    eventsCount: store.events.length,
    medicationsCount: store.medications.length,
    medicationLogsCount: store.medicationLogs.length,
    medicationChangesCount: store.medicationChanges.length,
    cycleEntriesCount: Object.keys(store.cycleEntries).length,
    firstDate: dates[0],
    lastDate: dates[dates.length - 1],
  };
}

async function readLegacyIndexedDb(): Promise<unknown | null> {
  if (typeof indexedDB === 'undefined') return null;

  const factory = indexedDB as IDBFactory & {
    databases?: () => Promise<Array<{ name?: string }>>;
  };

  // The databases() API lets us inspect without accidentally creating a legacy DB.
  if (typeof factory.databases !== 'function') return null;

  const databases = await factory.databases();
  if (!databases.some((database) => database.name === LEGACY_DB_NAME)) {
    return null;
  }

  const db = await openExistingDatabase(LEGACY_DB_NAME);
  if (!db) return null;

  try {
    return await readFromIDB(db);
  } finally {
    db.close();
  }
}

async function discoverLegacyData(): Promise<LegacyMigrationPrompt> {
  const drafts: LegacyCandidateDraft[] = [];
  const unreadableSources: string[] = [];

  if (typeof localStorage !== 'undefined') {
    for (const legacyKey of LEGACY_LOCALSTORAGE_KEYS) {
      let raw: string | null;

      try {
        raw = localStorage.getItem(legacyKey.key);
      } catch {
        unreadableSources.push('Armazenamento local antigo');
        break;
      }

      if (!raw) continue;

      try {
        drafts.push({
          sourceLabel: legacyKey.label,
          store: parseLegacyStore(raw),
        });
      } catch {
        unreadableSources.push(legacyKey.label);
      }
    }
  }

  try {
    const raw = await readLegacyIndexedDb();
    if (raw !== null && raw !== undefined) {
      try {
        const candidate =
          raw &&
          typeof raw === 'object' &&
          'data' in raw &&
          'format' in raw &&
          raw.format === 'observatorio-backup'
            ? raw.data
            : raw;
        drafts.push({
          sourceLabel: 'Banco local de uma versão anterior',
          store: sanitizeStoreForLoad(candidate),
        });
      } catch {
        unreadableSources.push('Banco local de uma versão anterior');
      }
    }
  } catch {
    unreadableSources.push('Banco local de uma versão anterior');
  }

  // Old IndexedDB and localStorage mirrors can contain the same dataset.
  // Collapse exact duplicates, but never merge distinct datasets automatically.
  const grouped = new Map<string, LegacyMigrationCandidate>();
  for (const draft of drafts) {
    const signature = JSON.stringify(draft.store);
    const existing = grouped.get(signature);
    if (existing) {
      existing.sourceLabels.push(draft.sourceLabel);
      continue;
    }

    const id = `legacy-${grouped.size + 1}`;
    grouped.set(signature, {
      id,
      sourceLabels: [draft.sourceLabel],
      store: draft.store,
      summary: summarizeLegacyStore(draft.store),
    });
  }

  return {
    candidates: [...grouped.values()],
    unreadableSources: [...new Set(unreadableSources)],
  };
}

function readCurrentLocalStorageMirror(): ObservatorioStore | null {
  if (typeof localStorage === 'undefined') return null;
  const raw = localStorage.getItem(MIRROR_STORAGE_KEY);
  if (!raw) return null;
  return unwrapStorageEnvelope(JSON.parse(raw));
}

function writeLocalStorageMirror(store: ObservatorioStore): void {
  if (typeof localStorage === 'undefined') {
    throw new Error('Armazenamento local alternativo indisponível.');
  }
  localStorage.setItem(
    MIRROR_STORAGE_KEY,
    JSON.stringify(createStorageEnvelope(store))
  );
}

function markFallbackAsAuthoritative(): void {
  if (typeof localStorage === 'undefined') {
    throw new Error('Não foi possível marcar a cópia alternativa como fonte principal.');
  }
  localStorage.setItem(FALLBACK_ACTIVE_KEY, 'true');
}

function clearFallbackMarker(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(FALLBACK_ACTIVE_KEY);
    }
  } catch {
    // IndexedDB remains the primary store; the mirror is only a secondary copy.
  }
}

function isFallbackAuthoritative(): boolean {
  try {
    return (
      typeof localStorage !== 'undefined' &&
      localStorage.getItem(FALLBACK_ACTIVE_KEY) === 'true'
    );
  } catch {
    return false;
  }
}

function quarantineInvalidRecord(raw: unknown): void {
  if (typeof localStorage === 'undefined') {
    throw new Error('Não foi possível preservar uma cópia de segurança dos dados inválidos.');
  }

  const key = `${RECOVERY_STORAGE_PREFIX}${new Date().toISOString()}`;
  const payload = JSON.stringify({
    capturedAt: new Date().toISOString(),
    reason: 'Registro do banco do Observatório não passou pela validação de identidade ou estrutura.',
    originalData: raw,
  });
  localStorage.setItem(key, payload);
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Erro desconhecido de armazenamento.';
}

export async function loadObservatorioStore(): Promise<StorageLoadResult> {
  let db: IDBDatabase;

  try {
    db = await openDatabase();
  } catch (idbError) {
    try {
      const fallback = readCurrentLocalStorageMirror();
      if (fallback) {
        return {
          store: fallback,
          warning:
            'O banco principal do Observatório está indisponível. Os registros foram carregados da cópia identificada deste aplicativo; faça um backup JSON antes de continuar.',
        };
      }
    } catch (fallbackError) {
      throw new Error(
        `Não foi possível validar a cópia identificada do Observatório. Os dados não foram substituídos. ${errorMessage(fallbackError)}`
      );
    }

    throw new Error(
      `Não foi possível acessar o banco principal nem localizar uma cópia identificada do Observatório. Para proteger seus registros, o aplicativo bloqueou a edição. ${errorMessage(idbError)}`
    );
  }

  try {
    let existing: unknown;
    try {
      existing = await readFromIDB(db);
    } catch (readError) {
      try {
        const fallback = readCurrentLocalStorageMirror();
        if (fallback) {
          return {
            store: fallback,
            warning:
              'Houve uma falha de leitura no banco principal. Os registros foram recuperados da cópia identificada do Observatório; faça um backup JSON antes de continuar.',
          };
        }
      } catch (fallbackError) {
        throw new Error(
          `Não foi possível validar a cópia identificada do Observatório. ${errorMessage(fallbackError)}`
        );
      }

      throw new Error(
        `Não foi possível ler o banco local e não há uma cópia identificada válida. Os dados não foram substituídos. ${errorMessage(readError)}`
      );
    }

    if (isFallbackAuthoritative()) {
      const fallback = readCurrentLocalStorageMirror();
      if (!fallback) {
        throw new Error(
          'O navegador marcou a cópia alternativa como a versão mais recente, mas ela não pôde ser validada. Os dados não foram substituídos.'
        );
      }
      try {
        await writeToIDB(db, createStorageEnvelope(fallback));
        clearFallbackMarker();
        return { store: fallback };
      } catch {
        return {
          store: fallback,
          warning:
            'A cópia alternativa identificada contém a versão mais recente dos registros. O banco principal ainda não aceitou a migração; faça um backup JSON.',
        };
      }
    }

    if (existing !== undefined && existing !== null) {
      try {
        return { store: unwrapStorageEnvelope(existing) };
      } catch (validationError) {
        let fallback: ObservatorioStore | null = null;
        try {
          fallback = readCurrentLocalStorageMirror();
        } catch {
          // Keep the invalid primary payload quarantined and block editing below.
        }

        if (!fallback) {
          try {
            quarantineInvalidRecord(existing);
          } catch {
            // The load remains blocked even if the recovery copy cannot be written.
          }
          throw validationError;
        }

        quarantineInvalidRecord(existing);
        markFallbackAsAuthoritative();
        return {
          store: fallback,
          warning:
            'O banco principal apresentou dados sem identidade válida ou inconsistentes. Uma cópia bruta foi preservada no armazenamento de recuperação e os registros foram carregados do espelho identificado. Exporte um backup JSON antes de continuar.',
        };
      }
    }

    const mirror = readCurrentLocalStorageMirror();
    if (mirror) {
      try {
        await writeToIDB(db, createStorageEnvelope(mirror));
        clearFallbackMarker();
        return { store: mirror };
      } catch {
        return {
          store: mirror,
          warning:
            'Os registros foram recuperados da cópia identificada, mas não foi possível atualizá-los no banco principal. Faça um backup JSON.',
        };
      }
    }

    const migration = await discoverLegacyData();
    if (migration.candidates.length > 0 || migration.unreadableSources.length > 0) {
      return {
        store: createEmptyStore(),
        migration,
      };
    }

    const emptyStore = createEmptyStore();
    await writeToIDB(db, createStorageEnvelope(emptyStore));
    try {
      writeLocalStorageMirror(emptyStore);
    } catch {
      // IndexedDB has already established the app-specific store.
    }
    return { store: emptyStore };
  } finally {
    db.close();
  }
}

export async function saveObservatorioStore(
  store: ObservatorioStore
): Promise<StorageSaveResult> {
  let db: IDBDatabase | null = null;
  const envelope = createStorageEnvelope(store);

  try {
    db = await openDatabase();
    await writeToIDB(db, envelope);
    clearFallbackMarker();

    try {
      writeLocalStorageMirror(store);
      return { backend: 'indexeddb' };
    } catch {
      return {
        backend: 'indexeddb',
        warning:
          'Os dados foram gravados no banco principal, mas a cópia alternativa não pôde ser atualizada. Exporte um backup JSON periodicamente.',
      };
    }
  } catch (idbError) {
    try {
      writeLocalStorageMirror(store);
      markFallbackAsAuthoritative();
      return {
        backend: 'localstorage',
        warning:
          'O banco principal não respondeu. Esta alteração foi salva apenas na cópia identificada deste navegador. Exporte um backup JSON e evite limpar os dados do navegador.',
      };
    } catch (localStorageError) {
      throw new Error(
        `Não foi possível gravar os registros em nenhum armazenamento. A alteração não foi confirmada. Banco principal: ${errorMessage(idbError)} Cópia alternativa: ${errorMessage(localStorageError)}`
      );
    }
  } finally {
    db?.close();
  }
}

export async function initializeObservatorioFromLegacy(
  store: ObservatorioStore
): Promise<StorageSaveResult> {
  // Legacy sources are intentionally left untouched after this explicit choice.
  return saveObservatorioStore(store);
}
