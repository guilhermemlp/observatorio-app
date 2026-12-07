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
  });
}

function readFromIDB(db: IDBDatabase): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const os = tx.objectStore(STORE_NAME);
    const req = os.get(RECORD_KEY);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Falha ao ler dados locais.'));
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

function readLegacyLocalStorage(): ObservatorioStore | null {
  if (typeof localStorage === 'undefined') return null;
  for (const key of LEGACY_LOCALSTORAGE_KEYS) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      // Support wrapped { data: ... } or direct store
      const candidate =
        parsed && typeof parsed === 'object' && 'data' in parsed && parsed.format === 'observatorio-backup'
          ? parsed.data
          : parsed;
      return sanitizeStoreForLoad(candidate);
    } catch {
      // Ignore malformed legacy entry
    }
  }
  return null;
}

function writeLocalStorageMirror(store: ObservatorioStore): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(MIRROR_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Quota errors on localStorage mirror must not break IndexedDB primary save
  }
}

export async function loadObservatorioStore(): Promise<ObservatorioStore> {
  try {
    const db = await openDatabase();
    try {
      const existing = await readFromIDB(db);
      if (existing !== undefined && existing !== null) {
        return sanitizeStoreForLoad(existing);
      }

      const migrated = readLegacyLocalStorage();
      const initial = migrated ?? createEmptyStore();
      if (migrated) {
        await writeToIDB(db, initial);
        writeLocalStorageMirror(initial);
      }
      return initial;
    } finally {
      db.close();
    }
  } catch {
    const fallback = readLegacyLocalStorage();
    return fallback ?? createEmptyStore();
  }
}

export async function saveObservatorioStore(store: ObservatorioStore): Promise<void> {
  try {
    const db = await openDatabase();
    try {
      await writeToIDB(db, store);
      writeLocalStorageMirror(store);
    } finally {
      db.close();
    }
  } catch (err) {
    // Fallback mirror if IndexedDB is blocked in restricted mode
    writeLocalStorageMirror(store);
    throw err;
  }
}
