import { isValidISODate } from '../lib/date';
import {
  ALL_DIMENSION_IDS,
  EVENT_CATEGORY_LABELS,
  MEDICATION_STATUS_LABELS,
  isScaleValue,
} from './dimensions';
import type {
  CycleEntry,
  DailyEntry,
  DimensionId,
  DimensionResponse,
  EventEntry,
  ISODate,
  Medication,
  MedicationChange,
  MedicationLog,
  NoteEntry,
  ObservatorioBackup,
  ObservatorioStore,
  PinnedReferenceVersion,
  ScaleValue,
} from './types';

export function createEmptyStore(): ObservatorioStore {
  return {
    dailyEntries: {},
    notes: [],
    events: [],
    medications: [],
    medicationLogs: [],
    medicationChanges: [],
    pinnedReferences: {},
    cycleEntries: {},
  };
}

export function hasAnyUserData(store: ObservatorioStore): boolean {
  return (
    Object.keys(store.dailyEntries).length > 0 ||
    store.notes.length > 0 ||
    store.events.length > 0 ||
    store.medications.length > 0 ||
    store.medicationLogs.length > 0 ||
    store.medicationChanges.length > 0 ||
    Object.values(store.pinnedReferences).some((versions) => (versions?.length ?? 0) > 0) ||
    Object.keys(store.cycleEntries).length > 0
  );
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidMainValue(val: unknown): boolean {
  return isScaleValue(val) || val === 'varied' || val === 'unable';
}

function validateDimensionResponse(raw: unknown): raw is DimensionResponse {
  if (!isPlainObject(raw)) return false;
  if (raw.value !== undefined && !isValidMainValue(raw.value)) return false;
  if (raw.details !== undefined) {
    if (!isPlainObject(raw.details)) return false;
    for (const val of Object.values(raw.details)) {
      if (typeof val === 'string') continue;
      if (Array.isArray(val) && val.every((item) => typeof item === 'string')) continue;
      return false;
    }
  }
  return true;
}

export interface BackupValidationResult {
  valid: boolean;
  errors: string[];
  backup?: ObservatorioBackup;
  summary?: {
    exportedAt: string;
    dailyEntriesCount: number;
    notesCount: number;
    eventsCount: number;
    medicationsCount: number;
    medicationLogsCount: number;
    medicationChangesCount: number;
    pinnedReferencesCount: number;
    cycleEntriesCount: number;
  };
}

export function validateBackupPayload(raw: unknown): BackupValidationResult {
  const errors: string[] = [];

  if (!isPlainObject(raw)) {
    return { valid: false, errors: ['O arquivo não contém um objeto JSON válido.'] };
  }
  if (raw.format !== 'observatorio-backup') {
    errors.push('Identificador de formato inválido (esperado: "observatorio-backup").');
  }
  if (raw.version !== 1) {
    errors.push('Versão de backup não suportada (esperada: 1).');
  }
  if (typeof raw.exportedAt !== 'string' || !raw.exportedAt) {
    errors.push('Data de exportação ausente ou inválida.');
  }
  if (!isPlainObject(raw.data)) {
    errors.push('Objeto "data" ausente ou inválido.');
    return { valid: false, errors };
  }

  const data = raw.data;

  // Validate dailyEntries
  if (!isPlainObject(data.dailyEntries)) {
    errors.push('Campo "dailyEntries" deve ser um objeto indexado por data.');
  } else {
    for (const [dateKey, entry] of Object.entries(data.dailyEntries)) {
      if (!isValidISODate(dateKey)) {
        errors.push(`Data inválida em dailyEntries: "${dateKey}".`);
        break;
      }
      if (!isPlainObject(entry) || entry.date !== dateKey || !isPlainObject(entry.responses)) {
        errors.push(`Registro diário inválido na data ${dateKey}.`);
        break;
      }
      for (const [dimKey, resp] of Object.entries(entry.responses)) {
        if (!ALL_DIMENSION_IDS.includes(dimKey as DimensionId)) {
          errors.push(`Dimensão desconhecida "${dimKey}" na data ${dateKey}.`);
          break;
        }
        if (!validateDimensionResponse(resp)) {
          errors.push(`Resposta inválida para "${dimKey}" na data ${dateKey}.`);
          break;
        }
      }
    }
  }

  // Validate notes
  if (!Array.isArray(data.notes)) {
    errors.push('Campo "notes" deve ser uma lista.');
  } else {
    for (const note of data.notes) {
      if (
        !isPlainObject(note) ||
        typeof note.id !== 'string' ||
        !note.id ||
        !isValidISODate(note.date) ||
        typeof note.content !== 'string'
      ) {
        errors.push('Há anotação com estrutura, identificador ou data inválidos.');
        break;
      }
    }
  }

  // Validate events
  if (!Array.isArray(data.events)) {
    errors.push('Campo "events" deve ser uma lista.');
  } else {
    for (const ev of data.events) {
      if (
        !isPlainObject(ev) ||
        typeof ev.id !== 'string' ||
        !ev.id ||
        !isValidISODate(ev.date) ||
        typeof ev.title !== 'string' ||
        !ev.title.trim() ||
        typeof ev.category !== 'string' ||
        !(ev.category in EVENT_CATEGORY_LABELS) ||
        (ev.intensity !== null && !isScaleValue(ev.intensity))
      ) {
        errors.push('Há acontecimento com estrutura, categoria, intensidade ou data inválidos.');
        break;
      }
    }
  }

  // Validate medications & relational integrity
  const medicationIds = new Set<string>();
  if (!Array.isArray(data.medications)) {
    errors.push('Campo "medications" deve ser uma lista.');
  } else {
    for (const med of data.medications) {
      if (
        !isPlainObject(med) ||
        typeof med.id !== 'string' ||
        !med.id ||
        typeof med.name !== 'string' ||
        !med.name.trim() ||
        !isValidISODate(med.startDate) ||
        (med.endDate !== undefined && med.endDate !== '' && !isValidISODate(med.endDate)) ||
        typeof med.archived !== 'boolean'
      ) {
        errors.push('Há cadastro de medicação com estrutura ou datas inválidas.');
        break;
      }
      medicationIds.add(med.id);
    }
  }

  if (!Array.isArray(data.medicationLogs)) {
    errors.push('Campo "medicationLogs" deve ser uma lista.');
  } else {
    for (const log of data.medicationLogs) {
      if (
        !isPlainObject(log) ||
        typeof log.id !== 'string' ||
        !log.id ||
        typeof log.medicationId !== 'string' ||
        !medicationIds.has(log.medicationId) ||
        !isValidISODate(log.date) ||
        typeof log.status !== 'string' ||
        !(log.status in MEDICATION_STATUS_LABELS)
      ) {
        errors.push('Há registro de uso de medicação inválido ou sem cadastro correspondente.');
        break;
      }
    }
  }

  if (!Array.isArray(data.medicationChanges)) {
    errors.push('Campo "medicationChanges" deve ser uma lista.');
  } else {
    for (const chg of data.medicationChanges) {
      if (
        !isPlainObject(chg) ||
        typeof chg.id !== 'string' ||
        !chg.id ||
        typeof chg.medicationId !== 'string' ||
        !medicationIds.has(chg.medicationId) ||
        !isValidISODate(chg.date) ||
        !Array.isArray(chg.changes)
      ) {
        errors.push('Há histórico de alteração de medicação inválido ou órfão.');
        break;
      }
    }
  }

  // Validate pinnedReferences
  let pinnedReferencesCount = 0;
  if (!isPlainObject(data.pinnedReferences)) {
    errors.push('Campo "pinnedReferences" deve ser um objeto.');
  } else {
    for (const [dimKey, versions] of Object.entries(data.pinnedReferences)) {
      if (!ALL_DIMENSION_IDS.includes(dimKey as DimensionId) || !Array.isArray(versions)) {
        errors.push(`Referência fixada inválida para dimensão "${dimKey}".`);
        break;
      }
      for (const ver of versions) {
        if (
          !isPlainObject(ver) ||
          typeof ver.version !== 'number' ||
          ver.dimensionId !== dimKey ||
          !isValidISODate(ver.windowStart) ||
          !isValidISODate(ver.windowEnd) ||
          typeof ver.totalObservations !== 'number' ||
          !isPlainObject(ver.distribution) ||
          !isPlainObject(ver.percentages) ||
          (ver.predominantValue !== null && !isScaleValue(ver.predominantValue))
        ) {
          errors.push(`Versão de referência inválida em "${dimKey}".`);
          break;
        }
        pinnedReferencesCount += 1;
      }
    }
  }

  // Validate cycleEntries
  if (!isPlainObject(data.cycleEntries)) {
    errors.push('Campo "cycleEntries" deve ser um objeto.');
  } else {
    for (const [dateKey, entry] of Object.entries(data.cycleEntries)) {
      if (!isValidISODate(dateKey) || !isPlainObject(entry) || entry.date !== dateKey) {
        errors.push(`Registro de ciclo menstrual inválido na data "${dateKey}".`);
        break;
      }
      if (
        entry.cycleStartDate &&
        typeof entry.cycleStartDate === 'string' &&
        !isValidISODate(entry.cycleStartDate)
      ) {
        errors.push(`Data de início de ciclo inválida em ${dateKey}.`);
        break;
      }
      if (
        entry.bleedingEndDate &&
        typeof entry.bleedingEndDate === 'string' &&
        !isValidISODate(entry.bleedingEndDate)
      ) {
        errors.push(`Data de término de sangramento inválida em ${dateKey}.`);
        break;
      }
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const normalizedStore: ObservatorioStore = {
    dailyEntries: data.dailyEntries as Record<ISODate, DailyEntry>,
    notes: data.notes as NoteEntry[],
    events: data.events as EventEntry[],
    medications: data.medications as Medication[],
    medicationLogs: data.medicationLogs as MedicationLog[],
    medicationChanges: data.medicationChanges as MedicationChange[],
    pinnedReferences: data.pinnedReferences as Partial<
      Record<DimensionId, PinnedReferenceVersion[]>
    >,
    cycleEntries: data.cycleEntries as Record<ISODate, CycleEntry>,
  };

  return {
    valid: true,
    errors: [],
    backup: {
      format: 'observatorio-backup',
      version: 1,
      exportedAt: raw.exportedAt as string,
      data: normalizedStore,
    },
    summary: {
      exportedAt: raw.exportedAt as string,
      dailyEntriesCount: Object.keys(normalizedStore.dailyEntries).length,
      notesCount: normalizedStore.notes.length,
      eventsCount: normalizedStore.events.length,
      medicationsCount: normalizedStore.medications.length,
      medicationLogsCount: normalizedStore.medicationLogs.length,
      medicationChangesCount: normalizedStore.medicationChanges.length,
      pinnedReferencesCount,
      cycleEntriesCount: Object.keys(normalizedStore.cycleEntries).length,
    },
  };
}

export function sanitizeStoreForLoad(raw: unknown): ObservatorioStore {
  if (!isPlainObject(raw)) return createEmptyStore();
  const candidate: ObservatorioBackup = {
    format: 'observatorio-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      dailyEntries: isPlainObject(raw.dailyEntries) ? (raw.dailyEntries as Record<ISODate, DailyEntry>) : {},
      notes: Array.isArray(raw.notes) ? (raw.notes as NoteEntry[]) : [],
      events: Array.isArray(raw.events) ? (raw.events as EventEntry[]) : [],
      medications: Array.isArray(raw.medications) ? (raw.medications as Medication[]) : [],
      medicationLogs: Array.isArray(raw.medicationLogs) ? (raw.medicationLogs as MedicationLog[]) : [],
      medicationChanges: Array.isArray(raw.medicationChanges)
        ? (raw.medicationChanges as MedicationChange[])
        : [],
      pinnedReferences: isPlainObject(raw.pinnedReferences)
        ? (raw.pinnedReferences as Partial<Record<DimensionId, PinnedReferenceVersion[]>>)
        : {},
      cycleEntries: isPlainObject(raw.cycleEntries) ? (raw.cycleEntries as Record<ISODate, CycleEntry>) : {},
    },
  };
  const check = validateBackupPayload(candidate);
  return check.valid && check.backup ? check.backup.data : createEmptyStore();
}

export function buildPinnedReferenceFromCandidate(
  dimensionId: DimensionId,
  existingVersions: PinnedReferenceVersion[],
  candidate: {
    windowStart: ISODate;
    windowEnd: ISODate;
    totalObservations: number;
    distribution: Record<ScaleValue, number>;
    percentages: Record<ScaleValue, number>;
    predominantValue: ScaleValue | null;
  }
): PinnedReferenceVersion {
  const nextVersion =
    existingVersions.length > 0
      ? Math.max(...existingVersions.map((v) => v.version)) + 1
      : 1;

  return {
    version: nextVersion,
    dimensionId,
    windowStart: candidate.windowStart,
    windowEnd: candidate.windowEnd,
    totalObservations: candidate.totalObservations,
    distribution: { ...candidate.distribution },
    percentages: { ...candidate.percentages },
    predominantValue: candidate.predominantValue,
    pinnedAt: new Date().toISOString(),
  };
}
