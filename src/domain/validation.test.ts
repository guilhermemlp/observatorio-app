import { describe, expect, it } from 'vitest';
import { buildSampleObservatorioStore } from './demoData';
import {
  createEmptyStore,
  hasAnyUserData,
  sanitizeStoreForLoad,
  validateBackupPayload,
} from './validation';

describe('backup validation', () => {
  it('detects medication-only and cycle-only data before demo replacement', () => {
    const empty = createEmptyStore();
    expect(hasAnyUserData(empty)).toBe(false);

    const medicationOnly = createEmptyStore();
    medicationOnly.medications.push({
      id: 'med_1',
      name: 'Medication',
      dose: '10 mg',
      frequency: 'daily',
      startDate: '2026-12-01',
      archived: true,
      createdAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-01T10:00:00.000Z',
    });
    expect(hasAnyUserData(medicationOnly)).toBe(true);

    const cycleOnly = createEmptyStore();
    cycleOnly.cycleEntries['2026-12-01'] = {
      date: '2026-12-01',
      cycleMood: 'Oscilação',
      updatedAt: '2026-12-01T10:00:00.000Z',
    };
    expect(hasAnyUserData(cycleOnly)).toBe(true);
  });

  it('loads valid local data without changing its records', () => {
    const store = createEmptyStore();
    store.dailyEntries['2026-12-01'] = {
      date: '2026-12-01',
      responses: { humor: { value: 4 } },
      updatedAt: '2026-12-01T10:00:00.000Z',
    };

    expect(sanitizeStoreForLoad(store)).toEqual(store);
  });

  it('rejects invalid local data instead of silently returning an empty store', () => {
    const invalidStore = {
      ...createEmptyStore(),
      dailyEntries: {
        'not-a-date': {
          date: 'not-a-date',
          responses: { humor: { value: 3 } },
          updatedAt: '2026-12-01T10:00:00.000Z',
        },
      },
    };

    expect(() => sanitizeStoreForLoad(invalidStore)).toThrow(
      'Os dados locais foram encontrados, mas não passaram pela validação'
    );
  });

  it('rejects a malformed local store root without erasing it', () => {
    expect(() => sanitizeStoreForLoad(null)).toThrow(
      'Os dados locais não contêm um objeto de registros válido'
    );
  });

  it('accepts a valid observatorio-backup v1 payload', () => {
    const store = createEmptyStore();
    store.dailyEntries['2026-12-01'] = {
      date: '2026-12-01',
      responses: {
        humor: { value: 3 },
      },
      updatedAt: '2026-12-01T10:00:00.000Z',
    };
    const result = validateBackupPayload({
      format: 'observatorio-backup',
      version: 1,
      exportedAt: '2026-12-07T10:00:00.000Z',
      data: store,
    });
    expect(result.valid).toBe(true);
    expect(result.summary?.dailyEntriesCount).toBe(1);
  });

  it('validates the optional 35-day demo store cleanly', () => {
    const demo = buildSampleObservatorioStore('2026-12-07');
    const result = validateBackupPayload({
      format: 'observatorio-backup',
      version: 1,
      exportedAt: '2026-12-07T10:00:00.000Z',
      data: demo,
    });
    expect(result.valid).toBe(true);
    expect(result.summary?.dailyEntriesCount).toBeGreaterThanOrEqual(25);
  });

  it('rejects wrong format or orphan medication logs', () => {
    const store = createEmptyStore();
    store.medicationLogs.push({
      id: 'log_1',
      medicationId: 'missing_med',
      date: '2026-12-01',
      status: 'as_prescribed',
      createdAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-01T10:00:00.000Z',
    });

    const result = validateBackupPayload({
      format: 'wrong-format',
      version: 1,
      exportedAt: '2026-12-07T10:00:00.000Z',
      data: store,
    });

    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThanOrEqual(2);
  });

  it('rejects a medication end date earlier than its start date', () => {
    const store = createEmptyStore();
    store.medications.push({
      id: 'med_invalid_interval',
      name: 'Medication',
      dose: '10 mg',
      frequency: 'daily',
      startDate: '2026-12-05',
      endDate: '2026-12-04',
      archived: false,
      createdAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-01T10:00:00.000Z',
    });

    const result = validateBackupPayload({
      format: 'observatorio-backup',
      version: 1,
      exportedAt: '2026-12-07T10:00:00.000Z',
      data: store,
    });

    expect(result.valid).toBe(false);
    expect(result.errors).toContain(
      'Há cadastro de medicação com estrutura ou datas inválidas.'
    );
  });

});
