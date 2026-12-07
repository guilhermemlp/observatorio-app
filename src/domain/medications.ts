import type { ISODate, Medication } from './types';

export type MedicationLifecycleStatus = 'scheduled' | 'active' | 'ended' | 'archived';

/**
 * Describes the medication's current lifecycle using the recorded dates.
 * The end date is inclusive: a medication remains active through that date.
 */
export function getMedicationLifecycleStatus(
  medication: Medication,
  date: ISODate
): MedicationLifecycleStatus {
  if (medication.archived) return 'archived';
  if (medication.startDate > date) return 'scheduled';
  if (medication.endDate && medication.endDate < date) return 'ended';
  return 'active';
}

export function isMedicationActiveOnDate(
  medication: Medication,
  date: ISODate
): boolean {
  return getMedicationLifecycleStatus(medication, date) === 'active';
}

/**
 * Validates a log date against the treatment interval recorded for a medication.
 * Both start and end dates are inclusive. Archiving alone does not erase historical use.
 */
export function isMedicationDateWithinRecordedPeriod(
  medication: Medication,
  date: ISODate
): boolean {
  return (
    date >= medication.startDate &&
    (!medication.endDate || date <= medication.endDate)
  );
}
