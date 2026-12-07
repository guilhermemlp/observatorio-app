import type { ObservatorioStore } from '../domain/types';
import { createEmptyStore, sanitizeStoreForLoad } from '../domain/validation';

const DB_NAME = 'observatorio-local';
const DB_VERSION = 1;
const STORE_NAME = 'journal';
const RECORD_KEY = 'primary';

const LEGACY_LOCALSTORAGE_KEYS = [
  'observatorio:store:v1',
  'observatorio-local-mirror',
  'observatorio-store',
];
const MIRROR_STORAGE_KEY = 'observatorio:store:v1';
const RECOVERY_STORAGE_PREFIX = 'observatorio:recovery:v1:';
const FALLBACK_ACTIVE_KEY = 'observatorio:storage:fallback-active:v1';

export interface StorageLoadResult {
  store: ObservatorioStore;
  warning?: string;
}

export interface StorageSaveResult {
  backend: 'indexeddb' | 'localstorage';
  warning?: string;
}

interface LegacyStoreResult {
  store: ObservatorioStore;
  key: string;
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

function readFromIDB(db: IDBDatabase): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const os = tx.objectStore(STORE_NAME);
    const req = os.get(RECORD_KEY);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Falha ao ler dados locais.'));
    tx.onerror = () => reject(tx.error ?? new Error('Falha na leitura do banco local.'));
    tx.onabort = () => reject(tx.error ?? new Error('Leitura do banco local interrompida.'));
  });
}

function writeToIDB(db: IDBDatabase, payload: ObservatorioStore): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const os = tx.objectStore(STORE_NAME);
    os.put(payload, RECORD_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Falha ao gravar no banco local.'));
    tx.onabort = () => reject(tx.error ?? new Error('Gravação local interrompida.'));
  });
}

function readLegacyLocalStorage(): LegacyStoreResult | null {
  if (typeof localStorage === 'undefined') return null;

  const invalidEntries: string[] = [];

  for (const key of LEGACY_LOCALSTORAGE_KEYS) {
    let raw: string | null;

    try {
      raw = localStorage.getItem(key);
    } catch {
      throw new Error('O navegador bloqueou o acesso ao armazenamento alternativo.');
    }

    if (!raw) continue;

    try {
      const parsed: unknown = JSON.parse(raw);
      const candidate =
        parsed &&
        typeof parsed === 'object' &&
        'data' in parsed &&
        'format' in parsed &&
        parsed.format === 'observatorio-backup'
          ? parsed.data
          : parsed;

      return { store: sanitizeStoreForLoad(candidate), key };
    } catch (error) {
      invalidEntries.push(
        error instanceof Error ? `${key}: ${error.message}` : `${key}: conteúdo inválido`
      );
    }
  }

  if (invalidEntries.length > 0) {
    throw new Error(
      `Há dados no armazenamento alternativo, mas não foi possível validá-los. O conteúdo não foi apagado. ${invalidEntries.join(' ')}`
    );
  }

  return null;
}

function writeLocalStorageMirror(store: ObservatorioStore): void {
  if (typeof localStorage === 'undefined') {
    throw new Error('Armazenamento local alternativo indisponível.');
  }
  localStorage.setItem(MIRROR_STORAGE_KEY, JSON.stringify(store));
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
    reason: 'Registro do IndexedDB não passou pela validação automática.',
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
    const fallback = readLegacyLocalStorage();
    if (fallback) {
      return {
        store: fallback.store,
        warning:
          'O banco principal do navegador está indisponível. Os registros foram carregados da cópia alternativa; faça um backup JSON antes de continuar.',
      };
    }
    throw new Error(
      `Não foi possível acessar o banco principal nem localizar uma cópia alternativa validada. Para proteger seus registros, o aplicativo bloqueou a edição. ${errorMessage(idbError)}`
    );
  }

  try {
    let existing: unknown;
    try {
      existing = await readFromIDB(db);
    } catch (readError) {
      const fallback = readLegacyLocalStorage();
      if (fallback) {
        return {
          store: fallback.store,
          warning:
            'Houve uma falha de leitura no banco principal. Os registros foram recuperados da cópia alternativa; faça um backup JSON antes de continuar.',
        };
      }
      throw new Error(
        `Não foi possível ler o banco local e não há uma cópia alternativa validada. Os dados não foram substituídos. ${errorMessage(readError)}`
      );
    }

    if (isFallbackAuthoritative()) {
      const fallback = readLegacyLocalStorage();
      if (!fallback) {
        throw new Error(
          'O navegador marcou a cópia alternativa como a versão mais recente, mas ela não pôde ser validada. Os dados não foram substituídos.'
        );
      }
      try {
        await writeToIDB(db, fallback.store);
        clearFallbackMarker();
        return { store: fallback.store };
      } catch {
        return {
          store: fallback.store,
          warning:
            'A cópia alternativa contém a versão mais recente dos registros. O banco principal ainda não aceitou a migração; faça um backup JSON.',
        };
      }
    }

    if (existing !== undefined && existing !== null) {
      try {
        return { store: sanitizeStoreForLoad(existing) };
      } catch (validationError) {
        const fallback = readLegacyLocalStorage();
        if (!fallback) throw validationError;

        // Preserve the exact invalid IndexedDB payload before allowing later writes.
        quarantineInvalidRecord(existing);
        markFallbackAsAuthoritative();
        return {
          store: fallback.store,
          warning:
            'Alguns dados do banco principal apresentaram inconsistências. Uma cópia bruta foi preservada no armazenamento de recuperação e os registros foram carregados do espelho alternativo. Exporte um backup JSON e procure suporte antes de limpar os dados do navegador.',
        };
      }
    }

    const migrated = readLegacyLocalStorage();
    if (migrated) {
      try {
        await writeToIDB(db, migrated.store);
        clearFallbackMarker();
        return { store: migrated.store };
      } catch {
        return {
          store: migrated.store,
          warning:
            'Os registros foram carregados da cópia alternativa, mas não foi possível migrá-los para o banco principal. Faça um backup JSON.',
        };
      }
    }

    return { store: createEmptyStore() };
  } finally {
    db.close();
  }
}

export async function saveObservatorioStore(
  store: ObservatorioStore
): Promise<StorageSaveResult> {
  let db: IDBDatabase | null = null;

  try {
    db = await openDatabase();
    await writeToIDB(db, store);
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
          'O banco principal não respondeu. Esta alteração foi salva apenas na cópia alternativa do navegador. Exporte um backup JSON e evite limpar os dados do navegador.',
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
