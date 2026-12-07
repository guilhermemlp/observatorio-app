export type ISODate = string; // YYYY-MM-DD

export type DefaultDimensionId =
  | 'humor'
  | 'energia'
  | 'sono'
  | 'cognicao'
  | 'comportamento';

export type OptionalDimensionId = 'impulsividade' | 'recuperacao';

export type DimensionId = DefaultDimensionId | OptionalDimensionId;

export type ScaleValue = 1 | 2 | 3 | 4 | 5;

export type ExtraScaleOption = 'varied' | 'unable';

export type DimensionMainValue = ScaleValue | ExtraScaleOption;

export type DetailAnswerValue = string | string[];

export interface DimensionResponse {
  value?: DimensionMainValue;
  details?: Record<string, DetailAnswerValue>;
}

export interface DailyEntry {
  date: ISODate;
  responses: Partial<Record<DimensionId, DimensionResponse>>;
  updatedAt: string;
}

export interface NoteEntry {
  id: string;
  date: ISODate;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export type EventCategory =
  | 'trabalho'
  | 'relacionamento'
  | 'familia'
  | 'saude'
  | 'rotina'
  | 'conflito'
  | 'conquista'
  | 'estresse'
  | 'recuperacao'
  | 'outro';

export interface EventEntry {
  id: string;
  date: ISODate;
  title: string;
  category: EventCategory;
  intensity: ScaleValue | null;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Medication {
  id: string;
  name: string;
  dose: string;
  frequency: string;
  startDate: ISODate;
  endDate?: ISODate;
  notes?: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type MedicationLogStatus =
  | 'as_prescribed'
  | 'delayed'
  | 'missed'
  | 'not_taken'
  | 'not_applicable';

export interface MedicationLog {
  id: string;
  medicationId: string;
  date: ISODate;
  status: MedicationLogStatus;
  time?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MedicationFieldChange {
  field: 'name' | 'dose' | 'frequency';
  previousValue: string;
  newValue: string;
}

export interface MedicationChange {
  id: string;
  medicationId: string;
  date: ISODate;
  changedAt: string;
  changes: MedicationFieldChange[];
}

export interface PinnedReferenceVersion {
  version: number;
  dimensionId: DimensionId;
  windowStart: ISODate;
  windowEnd: ISODate;
  totalObservations: number;
  distribution: Record<ScaleValue, number>; // counts per scale point 1..5
  percentages: Record<ScaleValue, number>; // 0..100
  predominantValue: ScaleValue | null; // null if tie
  pinnedAt: string;
}

export interface CycleEntry {
  date: ISODate;
  isCycleStart?: boolean;
  cycleStartDate?: ISODate;
  perceivedPhase?: string;
  bleedingEndDate?: ISODate;
  bleedingIntensity?: string;
  flowPattern?: string;
  flowColor?: string;
  flowOdor?: string;
  spotting?: string;
  clots?: string;
  painTypes?: string[];
  painIntensity?: string;
  routineImpact?: string;
  symptomsBefore?: string[];
  symptomsDuring?: string[];
  symptomsAfter?: string[];
  cycleMood?: string;
  cycleSleep?: string;
  weightVariation?: string;
  bowelHabit?: string;
  gastroSymptoms?: string[];
  skinHair?: string;
  activityType?: string;
  activityDuration?: string;
  activityIntensity?: string;
  activityPerformance?: string;
  activityRecovery?: string;
  libido?: string;
  sexualActivity?: string;
  contraceptives?: string;
  hormones?: string;
  cycleMedications?: string;
  sexualityNotes?: string;
  otherNotes?: string;
  updatedAt: string;
}

export interface ObservatorioStore {
  dailyEntries: Record<ISODate, DailyEntry>;
  notes: NoteEntry[];
  events: EventEntry[];
  medications: Medication[];
  medicationLogs: MedicationLog[];
  medicationChanges: MedicationChange[];
  pinnedReferences: Partial<Record<DimensionId, PinnedReferenceVersion[]>>;
  cycleEntries: Record<ISODate, CycleEntry>;
}

export interface ObservatorioBackup {
  format: 'observatorio-backup';
  version: 1;
  exportedAt: string;
  data: ObservatorioStore;
}

export type ThemeMode = 'light' | 'dark';

export interface OptionalModulesConfig {
  impulsivity: boolean;
  recovery: boolean;
  menstrualCycle: boolean;
}

export interface UserPreferences {
  theme: ThemeMode;
  discreetMode: boolean;
  modules: OptionalModulesConfig;
}

export type NavSection = 'inicio' | 'registrar' | 'evolucao' | 'caderno' | 'mais';
