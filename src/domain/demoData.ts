import { addDaysISO, generateId, getTodayISO } from '../lib/date';
import type { ObservatorioStore, ScaleValue } from './types';

export function buildSampleObservatorioStore(today: string = getTodayISO()): ObservatorioStore {
  const dailyEntries: ObservatorioStore['dailyEntries'] = {};

  // Deterministic 35-day realistic observational sequence with intentional missing days (gaps)
  const missingOffsets = new Set([3, 8, 14, 21, 27, 31]);
  const patternHumor: Array<ScaleValue | 'varied'> = [
    3, 3, 2, 3, 2, 2, 3, 3, 4, 4, 3, 3, 2, 2, 2, 3, 3, 3, 'varied', 4, 4, 3, 3, 3, 2, 3, 3, 3, 4, 3, 3, 3, 3, 3, 3,
  ];
  const patternEnergia: ScaleValue[] = [
    3, 2, 2, 3, 2, 2, 3, 4, 4, 4, 3, 3, 2, 2, 2, 3, 3, 3, 4, 5, 4, 3, 3, 2, 2, 3, 3, 3, 4, 3, 3, 3, 3, 3, 3,
  ];
  const patternSono: ScaleValue[] = [
    4, 3, 2, 3, 3, 2, 3, 3, 2, 2, 3, 4, 3, 3, 2, 3, 4, 4, 2, 2, 3, 3, 4, 3, 3, 4, 4, 3, 3, 4, 4, 3, 4, 4, 4,
  ];
  const patternCognicao: ScaleValue[] = [
    3, 3, 2, 3, 2, 2, 3, 3, 4, 4, 3, 3, 2, 2, 3, 3, 3, 3, 4, 4, 3, 3, 3, 3, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3,
  ];
  const patternComportamento: ScaleValue[] = [
    3, 3, 2, 3, 2, 2, 3, 3, 4, 4, 3, 3, 2, 2, 2, 3, 3, 3, 4, 4, 3, 3, 3, 2, 2, 3, 3, 3, 4, 3, 3, 3, 3, 3, 3,
  ];

  for (let i = 34; i >= 0; i -= 1) {
    if (missingOffsets.has(i)) continue;
    const date = addDaysISO(today, -i);
    const idx = 34 - i;
    dailyEntries[date] = {
      date,
      responses: {
        humor: {
          value: patternHumor[idx],
          details:
            patternHumor[idx] === 2
              ? { emocoes: ['Desânimo', 'Ansiedade'], estabilidade: 'Oscilação leve' }
              : { emocoes: ['Calma'], estabilidade: 'Estável' },
        },
        energia: {
          value: patternEnergia[idx],
          details: {
            agitacao: patternEnergia[idx] >= 4 ? 'Moderada' : 'Nenhuma',
            atividade: patternEnergia[idx] >= 4 ? 'Aumentado' : 'Habitual',
          },
        },
        sono: {
          value: patternSono[idx],
          details: {
            duracao: patternSono[idx] <= 2 ? '4h a 5h' : '7h a 8h',
            acordar: patternSono[idx] <= 2 ? 'Cansado' : 'Descansado',
          },
        },
        cognicao: { value: patternCognicao[idx] },
        comportamento: { value: patternComportamento[idx] },
      },
      updatedAt: `${date}T21:00:00.000Z`,
    };
  }

  const medId = generateId('med');
  const medStart = addDaysISO(today, -45);
  const medChangeDate = addDaysISO(today, -15);
  const event1Date = addDaysISO(today, -25);
  const event2Date = addDaysISO(today, -15);
  const event3Date = addDaysISO(today, -5);

  return {
    dailyEntries,
    notes: [
      {
        id: generateId('nota'),
        date: addDaysISO(today, -15),
        content:
          'Semana mais corrida no trabalho, percebi o sono mais curto por dois dias seguidos.',
        createdAt: `${addDaysISO(today, -15)}T20:00:00.000Z`,
        updatedAt: `${addDaysISO(today, -15)}T20:00:00.000Z`,
      },
      {
        id: generateId('nota'),
        date: addDaysISO(today, -2),
        content:
          'Retomar caminhada no fim da tarde ajudou a desacelerar antes de dormir.',
        createdAt: `${addDaysISO(today, -2)}T20:00:00.000Z`,
        updatedAt: `${addDaysISO(today, -2)}T20:00:00.000Z`,
      },
    ],
    events: [
      {
        id: generateId('evento'),
        date: event1Date,
        title: 'Entrega de projeto com prazo apertado',
        category: 'trabalho',
        intensity: 4,
        description: 'Período de maior carga e alteração no horário de dormir.',
        createdAt: `${event1Date}T19:00:00.000Z`,
        updatedAt: `${event1Date}T19:00:00.000Z`,
      },
      {
        id: generateId('evento'),
        date: event2Date,
        title: 'Consulta de acompanhamento',
        category: 'saude',
        intensity: 2,
        description: 'Conversa sobre sono e rotina semanal.',
        createdAt: `${event2Date}T18:00:00.000Z`,
        updatedAt: `${event2Date}T18:00:00.000Z`,
      },
      {
        id: generateId('evento'),
        date: event3Date,
        title: 'Fim de semana tranquilo em família',
        category: 'familia',
        intensity: 3,
        createdAt: `${event3Date}T18:00:00.000Z`,
        updatedAt: `${event3Date}T18:00:00.000Z`,
      },
    ],
    medications: [
      {
        id: medId,
        name: 'Medicação de exemplo',
        dose: '50 mg',
        frequency: '22h · 1x ao dia',
        startDate: medStart,
        notes: 'Registro ilustrativo de demonstração.',
        archived: false,
        createdAt: `${medStart}T10:00:00.000Z`,
        updatedAt: `${medChangeDate}T10:00:00.000Z`,
      },
    ],
    medicationLogs: [
      {
        id: generateId('medlog'),
        medicationId: medId,
        date: addDaysISO(today, -2),
        status: 'as_prescribed',
        time: '22:05',
        createdAt: `${addDaysISO(today, -2)}T22:10:00.000Z`,
        updatedAt: `${addDaysISO(today, -2)}T22:10:00.000Z`,
      },
      {
        id: generateId('medlog'),
        medicationId: medId,
        date: addDaysISO(today, -1),
        status: 'delayed',
        time: '23:15',
        notes: 'Tomei um pouco mais tarde.',
        createdAt: `${addDaysISO(today, -1)}T23:20:00.000Z`,
        updatedAt: `${addDaysISO(today, -1)}T23:20:00.000Z`,
      },
    ],
    medicationChanges: [
      {
        id: generateId('medchg'),
        medicationId: medId,
        date: medChangeDate,
        changedAt: `${medChangeDate}T14:00:00.000Z`,
        changes: [
          {
            field: 'dose',
            previousValue: '25 mg',
            newValue: '50 mg',
          },
        ],
      },
    ],
    pinnedReferences: {},
    cycleEntries: {},
  };
}
