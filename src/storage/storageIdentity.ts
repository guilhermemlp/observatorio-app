import type { ObservatorioStore } from '../domain/types';
import { sanitizeStoreForLoad } from '../domain/validation';

export const STORAGE_APPLICATION_ID = 'observatorio-humor';
export const STORAGE_SCHEMA_VERSION = 1;

export interface ApplicationStorageEnvelope {
  applicationId: typeof STORAGE_APPLICATION_ID;
  schemaVersion: typeof STORAGE_SCHEMA_VERSION;
  savedAt: string;
  data: ObservatorioStore;
}

export function createStorageEnvelope(
  store: ObservatorioStore,
  savedAt = new Date().toISOString()
): ApplicationStorageEnvelope {
  return {
    applicationId: STORAGE_APPLICATION_ID,
    schemaVersion: STORAGE_SCHEMA_VERSION,
    savedAt,
    data: store,
  };
}

export function unwrapStorageEnvelope(raw: unknown): ObservatorioStore {
  if (
    typeof raw !== 'object' ||
    raw === null ||
    Array.isArray(raw) ||
    !('applicationId' in raw) ||
    !('schemaVersion' in raw) ||
    !('data' in raw)
  ) {
    throw new Error(
      'O registro não possui identificação de origem do Observatório. Ele não será carregado automaticamente.'
    );
  }

  const envelope = raw as Record<string, unknown>;

  if (envelope.applicationId !== STORAGE_APPLICATION_ID) {
    throw new Error(
      'O registro pertence a outra aplicação. Ele não será carregado pelo Observatório.'
    );
  }

  if (envelope.schemaVersion !== STORAGE_SCHEMA_VERSION) {
    throw new Error(
      'A versão do armazenamento não é compatível com esta versão do Observatório.'
    );
  }

  return sanitizeStoreForLoad(envelope.data);
}
