import { describe, expect, it } from 'vitest';
import { createEmptyStore } from '../domain/validation';
import {
  createStorageEnvelope,
  STORAGE_APPLICATION_ID,
  STORAGE_SCHEMA_VERSION,
  unwrapStorageEnvelope,
} from './storageIdentity';

describe('application storage identity', () => {
  it('wraps data with the Observatório application identity and schema version', () => {
    const store = createEmptyStore();
    const envelope = createStorageEnvelope(store, '2026-12-07T12:00:00.000Z');

    expect(envelope.applicationId).toBe(STORAGE_APPLICATION_ID);
    expect(envelope.schemaVersion).toBe(STORAGE_SCHEMA_VERSION);
    expect(envelope.data).toEqual(store);
    expect(unwrapStorageEnvelope(envelope)).toEqual(store);
  });

  it('rejects legacy raw stores without importing them as current data', () => {
    expect(() => unwrapStorageEnvelope(createEmptyStore())).toThrow(
      'não possui identificação de origem'
    );
  });

  it('rejects data marked as belonging to another application', () => {
    const envelope = createStorageEnvelope(createEmptyStore());
    expect(() =>
      unwrapStorageEnvelope({ ...envelope, applicationId: 'amparo' })
    ).toThrow('pertence a outra aplicação');
  });

  it('rejects unsupported storage schema versions', () => {
    const envelope = createStorageEnvelope(createEmptyStore());
    expect(() =>
      unwrapStorageEnvelope({ ...envelope, schemaVersion: 999 })
    ).toThrow('versão do armazenamento não é compatível');
  });
});
