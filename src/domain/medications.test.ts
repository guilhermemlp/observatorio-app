import { describe, expect, it } from 'vitest';
import {
  getMedicationLifecycleStatus,
  isMedicationActiveOnDate,
  isMedicationDateWithinRecordedPeriod,
} from './medications';
import type { Medication } from './types';

const medication: Medication = {
  id: 'med_1',
  name: 'Medicação de teste',
  dose: '10 mg',
  frequency: '1 vez ao dia',
  startDate: '2026-11-01',
  endDate: '2026-12-05',
  archived: false,
  createdAt: '2026-11-01T10:00:00.000Z',
  updatedAt: '2026-12-05T10:00:00.000Z',
};

describe('medication lifecycle', () => {
  it('considers the start and end dates inclusive', () => {
    expect(getMedicationLifecycleStatus(medication, '2026-11-01')).toBe('active');
    expect(getMedicationLifecycleStatus(medication, '2026-12-05')).toBe('active');
    expect(isMedicationActiveOnDate(medication, '2026-12-05')).toBe(true);
  });

  it('marks a medication as ended only after its end date', () => {
    expect(getMedicationLifecycleStatus(medication, '2026-12-06')).toBe('ended');
    expect(isMedicationActiveOnDate(medication, '2026-12-06')).toBe(false);
  });

  it('prioritizes an explicit archive state', () => {
    expect(
      getMedicationLifecycleStatus({ ...medication, archived: true }, '2026-12-01')
    ).toBe('archived');
  });

  it('identifies a future start date without calling it active', () => {
    expect(
      getMedicationLifecycleStatus(
        { ...medication, startDate: '2026-12-10', endDate: undefined },
        '2026-12-07'
      )
    ).toBe('scheduled');
  });

  it('accepts log dates inside the inclusive treatment interval only', () => {
    expect(isMedicationDateWithinRecordedPeriod(medication, '2026-11-01')).toBe(true);
    expect(isMedicationDateWithinRecordedPeriod(medication, '2026-12-05')).toBe(true);
    expect(isMedicationDateWithinRecordedPeriod(medication, '2026-10-31')).toBe(false);
    expect(isMedicationDateWithinRecordedPeriod(medication, '2026-12-06')).toBe(false);
  });

  it('allows historical logs for archived medications when dates remain in range', () => {
    expect(
      isMedicationDateWithinRecordedPeriod(
        { ...medication, archived: true },
        '2026-11-15'
      )
    ).toBe(true);
  });
});
