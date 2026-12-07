import { diffDaysISO, isValidISODate } from '../lib/date';
import type { CycleEntry, ISODate } from './types';

export interface CycleFieldDef {
  key: keyof Omit<CycleEntry, 'date' | 'updatedAt'>;
  label: string;
  type: 'boolean' | 'date' | 'single' | 'multi' | 'text';
  options?: string[];
  placeholder?: string;
}

export interface CycleFieldGroup {
  id: string;
  title: string;
  description?: string;
  fields: CycleFieldDef[];
}

export const CYCLE_FIELD_GROUPS: CycleFieldGroup[] = [
  {
    id: 'inicio',
    title: 'Início do ciclo',
    description: 'Data de início da menstruação, quando conhecida.',
    fields: [
      {
        key: 'isCycleStart',
        label: 'Esta data marca o início da menstruação',
        type: 'boolean',
      },
      {
        key: 'cycleStartDate',
        label: 'Data de início conhecida (se diferente)',
        type: 'date',
      },
    ],
  },
  {
    id: 'fase',
    title: 'Fase do ciclo',
    description: 'Fase percebida pela própria pessoa, se desejar informar. O app não infere fases automaticamente.',
    fields: [
      {
        key: 'perceivedPhase',
        label: 'Fase percebida',
        type: 'single',
        options: [
          'Menstrual',
          'Folicular',
          'Ovulatória',
          'Lútea',
          'Pré-menstrual',
          'Não sei / não informar',
        ],
      },
    ],
  },
  {
    id: 'sangramento',
    title: 'Sangramento',
    fields: [
      {
        key: 'bleedingEndDate',
        label: 'Data de término do sangramento',
        type: 'date',
      },
      {
        key: 'bleedingIntensity',
        label: 'Intensidade',
        type: 'single',
        options: ['Sem sangramento', 'Escape / spotting', 'Leve', 'Moderado', 'Intenso'],
      },
      {
        key: 'flowPattern',
        label: 'Padrão do fluxo',
        type: 'single',
        options: ['Contínuo', 'Intermitente', 'Irregular'],
      },
      {
        key: 'flowColor',
        label: 'Cor',
        type: 'single',
        options: ['Vermelho vivo', 'Vermelho escuro', 'Marrom', 'Rosado', 'Outro'],
      },
      {
        key: 'flowOdor',
        label: 'Odor',
        type: 'single',
        options: ['Habitual', 'Mais forte', 'Diferente do habitual'],
      },
      {
        key: 'spotting',
        label: 'Escapes fora do período esperado',
        type: 'single',
        options: ['Não', 'Sim, leve', 'Sim, frequente'],
      },
      {
        key: 'clots',
        label: 'Coágulos',
        type: 'single',
        options: ['Ausentes', 'Pequenos', 'Grandes / frequentes'],
      },
    ],
  },
  {
    id: 'dor_sintomas',
    title: 'Dor e sintomas',
    fields: [
      {
        key: 'painTypes',
        label: 'Tipos de dor',
        type: 'multi',
        options: [
          'Cólica abdominal',
          'Dor lombar',
          'Dor de cabeça / enxaqueca',
          'Sensibilidade nos seios',
          'Dor pélvica',
          'Dor muscular / articular',
        ],
      },
      {
        key: 'painIntensity',
        label: 'Intensidade da dor',
        type: 'single',
        options: ['Nenhuma', 'Leve', 'Moderada', 'Forte', 'Muito forte'],
      },
      {
        key: 'routineImpact',
        label: 'Impacto na rotina',
        type: 'single',
        options: ['Nenhum', 'Leve', 'Moderado', 'Limitou atividades'],
      },
      {
        key: 'symptomsBefore',
        label: 'Sintomas antes da menstruação',
        type: 'multi',
        options: [
          'Inchaço',
          'Irritabilidade',
          'Sensibilidade emocional',
          'Fadiga',
          'Desejos alimentares',
          'Insônia',
        ],
      },
      {
        key: 'symptomsDuring',
        label: 'Sintomas durante a menstruação',
        type: 'multi',
        options: [
          'Fadiga',
          'Tontura',
          'Náusea',
          'Calafrios / ondas de calor',
          'Inchaço',
          'Falta de apetite',
        ],
      },
      {
        key: 'symptomsAfter',
        label: 'Sintomas depois da menstruação',
        type: 'multi',
        options: ['Cansaço residual', 'Alívio gradual', 'Dor de cabeça', 'Fraqueza'],
      },
    ],
  },
  {
    id: 'corpo_bem_estar',
    title: 'Corpo e bem-estar',
    fields: [
      {
        key: 'cycleMood',
        label: 'Humor percebido no contexto do ciclo',
        type: 'single',
        options: ['Estável', 'Mais sensível', 'Rebaixado', 'Irritável', 'Variável'],
      },
      {
        key: 'cycleSleep',
        label: 'Sono',
        type: 'single',
        options: ['Habitual', 'Mais agitado', 'Mais sonolento', 'Insônia'],
      },
      {
        key: 'weightVariation',
        label: 'Peso ou variação percebida',
        type: 'text',
        placeholder: 'Ex.: sensação de retenção ou peso observado',
      },
      {
        key: 'bowelHabit',
        label: 'Hábito intestinal',
        type: 'single',
        options: ['Habitual', 'Mais preso', 'Mais solto', 'Alternado'],
      },
      {
        key: 'gastroSymptoms',
        label: 'Sintomas gastrointestinais',
        type: 'multi',
        options: ['Gases / estufamento', 'Náusea', 'Refluxo', 'Desconforto abdominal'],
      },
      {
        key: 'skinHair',
        label: 'Pele e cabelo',
        type: 'single',
        options: ['Habituais', 'Acne / oleosidade', 'Ressecamento', 'Queda percebida'],
      },
    ],
  },
  {
    id: 'atividade_fisica',
    title: 'Atividade física',
    fields: [
      {
        key: 'activityType',
        label: 'Modalidade',
        type: 'text',
        placeholder: 'Ex.: caminhada, corrida, musculação, yoga',
      },
      {
        key: 'activityDuration',
        label: 'Duração aproximada',
        type: 'text',
        placeholder: 'Ex.: 40 min',
      },
      {
        key: 'activityIntensity',
        label: 'Intensidade',
        type: 'single',
        options: ['Leve', 'Moderada', 'Intensa'],
      },
      {
        key: 'activityPerformance',
        label: 'Desempenho percebido',
        type: 'single',
        options: ['Abaixo do habitual', 'Habitual', 'Acima do habitual'],
      },
      {
        key: 'activityRecovery',
        label: 'Recuperação',
        type: 'single',
        options: ['Rápida', 'Habitual', 'Mais lenta / cansaço'],
      },
    ],
  },
  {
    id: 'sexualidade_contexto',
    title: 'Sexualidade e contexto',
    fields: [
      {
        key: 'libido',
        label: 'Libido percebida',
        type: 'single',
        options: ['Baixa', 'Habitual', 'Aumentada', 'Não informar'],
      },
      {
        key: 'sexualActivity',
        label: 'Atividade sexual (opcional)',
        type: 'single',
        options: ['Não houve', 'Com proteção', 'Sem proteção', 'Prefiro não informar'],
      },
      {
        key: 'contraceptives',
        label: 'Contraceptivos',
        type: 'text',
        placeholder: 'Se desejar registrar método ou observação',
      },
      {
        key: 'hormones',
        label: 'Hormônios',
        type: 'text',
        placeholder: 'Observações sobre uso hormonal',
      },
      {
        key: 'cycleMedications',
        label: 'Medicações relacionadas (ex.: analgesia)',
        type: 'text',
        placeholder: 'Ex.: analgésico, bolsa térmica...',
      },
      {
        key: 'sexualityNotes',
        label: 'Observações do contexto',
        type: 'text',
        placeholder: 'Notas adicionais opcionais',
      },
    ],
  },
  {
    id: 'outras_observacoes',
    title: 'Outras observações',
    fields: [
      {
        key: 'otherNotes',
        label: 'Campo livre',
        type: 'text',
        placeholder: 'Qualquer outra observação que queira guardar sobre esta data...',
      },
    ],
  },
];

export function hasCycleData(entry?: Partial<CycleEntry>): boolean {
  if (!entry) return false;
  return Object.entries(entry).some(([key, val]) => {
    if (key === 'date' || key === 'updatedAt') return false;
    if (typeof val === 'boolean') return val;
    if (Array.isArray(val)) return val.length > 0;
    return typeof val === 'string' && val.trim().length > 0;
  });
}

export interface CycleSummary {
  startDates: ISODate[];
  intervalsDays: Array<{ from: ISODate; to: ISODate; days: number }>;
  bleedingDurations: Array<{ start: ISODate; end: ISODate; days: number }>;
  totalEntries: number;
}

export function computeCycleSummary(
  entries: Record<ISODate, CycleEntry>,
  periodStart?: ISODate,
  periodEnd?: ISODate
): CycleSummary {
  const allEntries = Object.values(entries).filter((e) => hasCycleData(e));
  const reportEntries = allEntries.filter(
    (entry) =>
      (!periodStart || entry.date >= periodStart) &&
      (!periodEnd || entry.date <= periodEnd)
  );
  const startSet = new Set<ISODate>();

  for (const entry of allEntries) {
    if (entry.isCycleStart && isValidISODate(entry.date)) {
      startSet.add(entry.date);
    }
    if (entry.cycleStartDate && isValidISODate(entry.cycleStartDate)) {
      startSet.add(entry.cycleStartDate);
    }
  }

  const allStartDates = Array.from(startSet).sort();
  const startDates = allStartDates.filter(
    (date) =>
      (!periodStart || date >= periodStart) &&
      (!periodEnd || date <= periodEnd)
  );
  const intervalsDays: Array<{ from: ISODate; to: ISODate; days: number }> = [];
  for (let i = 1; i < allStartDates.length; i += 1) {
    const from = allStartDates[i - 1];
    const to = allStartDates[i];
    if ((periodStart && to < periodStart) || (periodEnd && to > periodEnd)) continue;
    const days = diffDaysISO(from, to);
    if (days > 0) {
      intervalsDays.push({ from, to, days });
    }
  }

  const bleedingDurations: Array<{ start: ISODate; end: ISODate; days: number }> = [];
  const seenBleedingIntervals = new Set<string>();
  for (const entry of reportEntries) {
    if (entry.bleedingEndDate && isValidISODate(entry.bleedingEndDate)) {
      const start =
        entry.cycleStartDate && isValidISODate(entry.cycleStartDate)
          ? entry.cycleStartDate
          : entry.isCycleStart
          ? entry.date
          : null;
      if (start) {
        const diff = diffDaysISO(start, entry.bleedingEndDate);
        const intervalKey = `${start}:${entry.bleedingEndDate}`;
        if (diff >= 0 && !seenBleedingIntervals.has(intervalKey)) {
          seenBleedingIntervals.add(intervalKey);
          bleedingDurations.push({
            start,
            end: entry.bleedingEndDate,
            days: diff + 1,
          });
        }
      }
    }
  }

  return {
    startDates,
    intervalsDays,
    bleedingDurations,
    totalEntries: reportEntries.length,
  };
}
