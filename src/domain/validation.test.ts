import { describe, expect, it } from 'vitest';
import { buildSampleObservatorioStore } from './demoData';
import { createEmptyStore, validateBackupPayload } from './validation';

describe('backup validation', () => {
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
});
