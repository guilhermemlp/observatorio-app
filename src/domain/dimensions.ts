import type {
  DailyEntry,
  DefaultDimensionId,
  DimensionId,
  DimensionMainValue,
  DimensionResponse,
  EventCategory,
  ExtraScaleOption,
  MedicationLogStatus,
  OptionalDimensionId,
  ScaleValue,
} from './types';

export interface ScaleOptionDef {
  value: ScaleValue;
  label: string;
  shortLabel: string;
}

export interface ExtraOptionDef {
  value: ExtraScaleOption;
  label: string;
}

export interface DetailFieldDef {
  key: string;
  label: string;
  type: 'single' | 'multi' | 'text';
  options?: string[];
  placeholder?: string;
}

export interface DimensionDefinition {
  id: DimensionId;
  title: string;
  summary: string;
  isOptional: boolean;
  centerIsReferenceNote?: string;
  scaleOptions: ScaleOptionDef[];
  extraOptions: ExtraOptionDef[];
  details: DetailFieldDef[];
}

export const DEFAULT_DIMENSION_IDS: DefaultDimensionId[] = [
  'humor',
  'energia',
  'sono',
  'cognicao',
  'comportamento',
];

export const OPTIONAL_DIMENSION_IDS: OptionalDimensionId[] = [
  'impulsividade',
  'recuperacao',
];

export const ALL_DIMENSION_IDS: DimensionId[] = [
  ...DEFAULT_DIMENSION_IDS,
  ...OPTIONAL_DIMENSION_IDS,
];

export const DIMENSIONS: DimensionDefinition[] = [
  {
    id: 'humor',
    title: 'Humor',
    summary: 'Humor predominante e sua variação percebida ao longo do dia.',
    isOptional: false,
    scaleOptions: [
      { value: 1, label: 'Muito rebaixado', shortLabel: 'Muito rebaixado' },
      { value: 2, label: 'Rebaixado', shortLabel: 'Rebaixado' },
      { value: 3, label: 'Habitual / estável', shortLabel: 'Habitual' },
      { value: 4, label: 'Elevado', shortLabel: 'Elevado' },
      { value: 5, label: 'Muito elevado', shortLabel: 'Muito elevado' },
    ],
    extraOptions: [
      { value: 'varied', label: 'Variou bastante' },
      { value: 'unable', label: 'Não consegui avaliar' },
    ],
    details: [
      {
        key: 'emocoes',
        label: 'Emoções presentes',
        type: 'multi',
        options: [
          'Tristeza',
          'Desânimo',
          'Ansiedade',
          'Irritabilidade',
          'Calma',
          'Contentamento',
          'Euforia',
          'Apatia',
        ],
      },
      {
        key: 'estabilidade',
        label: 'Estabilidade ao longo do dia',
        type: 'single',
        options: ['Estável', 'Oscilação leve', 'Oscilação acentuada'],
      },
      {
        key: 'observacao',
        label: 'Contexto breve do humor',
        type: 'text',
        placeholder: 'Se desejar, descreva o que percebeu hoje...',
      },
    ],
  },
  {
    id: 'energia',
    title: 'Energia e ativação',
    summary: 'Energia, disposição, agitação, inquietação e atividade.',
    isOptional: false,
    scaleOptions: [
      { value: 1, label: 'Muito abaixo do habitual', shortLabel: 'Muito abaixo' },
      { value: 2, label: 'Abaixo do habitual', shortLabel: 'Abaixo' },
      { value: 3, label: 'Dentro do habitual', shortLabel: 'Habitual' },
      { value: 4, label: 'Acima do habitual', shortLabel: 'Acima' },
      { value: 5, label: 'Muito acima do habitual', shortLabel: 'Muito acima' },
    ],
    extraOptions: [
      { value: 'varied', label: 'Variou bastante' },
      { value: 'unable', label: 'Não consegui avaliar' },
    ],
    details: [
      {
        key: 'agitacao',
        label: 'Agitação ou inquietação',
        type: 'single',
        options: ['Nenhuma', 'Leve', 'Moderada', 'Intensa'],
      },
      {
        key: 'fadiga',
        label: 'Cansaço ou fadiga percebida',
        type: 'single',
        options: ['Nenhum', 'Leve', 'Moderado', 'Intenso'],
      },
      {
        key: 'atividade',
        label: 'Nível de atividade ao longo do dia',
        type: 'single',
        options: ['Reduzido', 'Habitual', 'Aumentado'],
      },
    ],
  },
  {
    id: 'sono',
    title: 'Sono',
    summary: 'Qualidade percebida do sono, duração aproximada e sensação ao acordar.',
    isOptional: false,
    centerIsReferenceNote:
      'Em Sono, as opções descrevem a qualidade percebida, não uma comparação direta com o habitual.',
    scaleOptions: [
      { value: 1, label: 'Muito ruim / fragmentado', shortLabel: 'Muito ruim' },
      { value: 2, label: 'Pouco reparador', shortLabel: 'Pouco reparador' },
      { value: 3, label: 'Regular', shortLabel: 'Regular' },
      { value: 4, label: 'Bom / reparador', shortLabel: 'Bom' },
      { value: 5, label: 'Muito bom / profundo', shortLabel: 'Muito bom' },
    ],
    extraOptions: [{ value: 'unable', label: 'Não consegui avaliar' }],
    details: [
      {
        key: 'duracao',
        label: 'Duração aproximada do sono',
        type: 'single',
        options: ['Menos de 4h', '4h a 5h', '6h a 7h', '7h a 8h', '8h a 9h', 'Mais de 9h'],
      },
      {
        key: 'acordar',
        label: 'Sensação ao acordar',
        type: 'single',
        options: ['Descansado', 'Sonolento', 'Cansado', 'Acelerado'],
      },
      {
        key: 'continuar_dormindo',
        label: 'Necessidade de continuar dormindo',
        type: 'single',
        options: ['Não', 'Leve', 'Forte'],
      },
      {
        key: 'despertares',
        label: 'Despertares durante a noite',
        type: 'single',
        options: ['Nenhum', 'Alguns', 'Frequentes'],
      },
    ],
  },
  {
    id: 'cognicao',
    title: 'Pensamentos e cognição',
    summary: 'Velocidade dos pensamentos, concentração, ruminação e atividade mental.',
    isOptional: false,
    scaleOptions: [
      { value: 1, label: 'Muito lentificados', shortLabel: 'Muito lentos' },
      { value: 2, label: 'Lentificados', shortLabel: 'Lentificados' },
      { value: 3, label: 'Dentro do habitual', shortLabel: 'Habitual' },
      { value: 4, label: 'Acelerados', shortLabel: 'Acelerados' },
      { value: 5, label: 'Muito acelerados', shortLabel: 'Muito acelerados' },
    ],
    extraOptions: [
      { value: 'varied', label: 'Variou bastante' },
      { value: 'unable', label: 'Não consegui avaliar' },
    ],
    details: [
      {
        key: 'concentracao',
        label: 'Concentração percebida',
        type: 'single',
        options: ['Muito difícil', 'Reduzida', 'Habitual', 'Foco intenso'],
      },
      {
        key: 'ruminacao',
        label: 'Ruminação ou pensamentos repetitivos',
        type: 'single',
        options: ['Ausentes', 'Leves', 'Frequentes', 'Intensos'],
      },
      {
        key: 'clareza',
        label: 'Clareza mental',
        type: 'single',
        options: ['Nublada / confusa', 'Habitual', 'Muito nítida'],
      },
    ],
  },
  {
    id: 'comportamento',
    title: 'Comportamento e sociabilidade',
    summary: 'Interação, fala, iniciativa, quantidade de atividades e projetos.',
    isOptional: false,
    scaleOptions: [
      { value: 1, label: 'Muito retraído', shortLabel: 'Muito retraído' },
      { value: 2, label: 'Mais retraído', shortLabel: 'Retraído' },
      { value: 3, label: 'Dentro do habitual', shortLabel: 'Habitual' },
      { value: 4, label: 'Mais expansivo / ativo', shortLabel: 'Expansivo' },
      { value: 5, label: 'Muito expansivo / agitado', shortLabel: 'Muito expansivo' },
    ],
    extraOptions: [
      { value: 'varied', label: 'Variou bastante' },
      { value: 'unable', label: 'Não consegui avaliar' },
    ],
    details: [
      {
        key: 'fala',
        label: 'Fala e ritmo de conversa',
        type: 'single',
        options: ['Pouca fala', 'Habitual', 'Mais falante', 'Muito rápido'],
      },
      {
        key: 'interacao',
        label: 'Interação social',
        type: 'single',
        options: ['Evitou contato', 'Reduzida', 'Habitual', 'Aumentada'],
      },
      {
        key: 'iniciativa',
        label: 'Iniciativa e quantidade de atividades',
        type: 'single',
        options: ['Pouca iniciativa', 'Habitual', 'Muitos projetos'],
      },
      {
        key: 'conclusao',
        label: 'Conclusão de atividades iniciadas',
        type: 'single',
        options: ['Dificuldade para concluir', 'Parcial', 'Concluiu o planejado'],
      },
    ],
  },
  {
    id: 'impulsividade',
    title: 'Impulsividade e compulsividade',
    summary:
      'Diferencia vontades percebidas, dificuldade para resistir e comportamento efetivamente realizado.',
    isOptional: true,
    scaleOptions: [
      { value: 1, label: 'Sem impulsos perceptíveis', shortLabel: 'Sem impulsos' },
      { value: 2, label: 'Leves / manejáveis', shortLabel: 'Leves' },
      { value: 3, label: 'Moderados', shortLabel: 'Moderados' },
      { value: 4, label: 'Fortes', shortLabel: 'Fortes' },
      { value: 5, label: 'Muito intensos', shortLabel: 'Muito intensos' },
    ],
    extraOptions: [{ value: 'unable', label: 'Não consegui avaliar' }],
    details: [
      {
        key: 'vontades',
        label: 'Vontades e impulsos percebidos',
        type: 'single',
        options: ['Ausentes', 'Passageiros', 'Persistentes', 'Intensos'],
      },
      {
        key: 'pensamentos_repetitivos',
        label: 'Pensamentos repetitivos sobre uma ação',
        type: 'single',
        options: ['Não', 'Leves', 'Frequentes'],
      },
      {
        key: 'dificuldade_resistir',
        label: 'Dificuldade para adiar, administrar ou resistir',
        type: 'single',
        options: ['Nenhuma', 'Baixa', 'Moderada', 'Alta'],
      },
      {
        key: 'comportamento_realizado',
        label: 'Comportamento impulsivo ou repetitivo realizado',
        type: 'single',
        options: ['Não realizei', 'Realizei parcialmente', 'Realizei'],
      },
      {
        key: 'percepcao_controle',
        label: 'Percepção de dificuldade ou perda de controle',
        type: 'single',
        options: [
          'Sem perda de controle',
          'Controle difícil, mas mantido',
          'Sensação de perda de controle',
        ],
      },
      {
        key: 'observacao',
        label: 'Observação breve',
        type: 'text',
        placeholder: 'Se quiser, anote o contexto sem julgamento...',
      },
    ],
  },
  {
    id: 'recuperacao',
    title: 'Recuperação',
    summary:
      'Acompanha vontade de consumir substâncias, contextos associados e estratégias utilizadas.',
    isOptional: true,
    scaleOptions: [
      { value: 1, label: 'Sem vontade de consumir', shortLabel: 'Sem vontade' },
      { value: 2, label: 'Pensamentos passageiros', shortLabel: 'Passageiros' },
      { value: 3, label: 'Vontade leve', shortLabel: 'Vontade leve' },
      { value: 4, label: 'Vontade moderada', shortLabel: 'Moderada' },
      { value: 5, label: 'Vontade intensa', shortLabel: 'Intensa' },
    ],
    extraOptions: [{ value: 'unable', label: 'Não consegui avaliar' }],
    details: [
      {
        key: 'capacidade_administrar',
        label: 'Capacidade de administrar a situação',
        type: 'single',
        options: [
          'Administrável com tranquilidade',
          'Exigiu esforço',
          'Muito difícil de administrar',
        ],
      },
      {
        key: 'contextos',
        label: 'Contextos associados',
        type: 'multi',
        options: [
          'Estresse',
          'Conflito',
          'Solidão',
          'Pessoas',
          'Lugares',
          'Emoções intensas',
          'Busca de alívio',
          'Outro',
        ],
      },
      {
        key: 'estrategias',
        label: 'Estratégias utilizadas',
        type: 'multi',
        options: [
          'Conversar com alguém',
          'Participar de grupo',
          'Mudar de ambiente',
          'Fazer uma pausa',
          'Procurar apoio',
          'Respiração / aterramento',
          'Atividade física',
          'Outra estratégia',
        ],
      },
      {
        key: 'observacao',
        label: 'Observação breve',
        type: 'text',
        placeholder: 'Situação percebida ou o que ajudou hoje...',
      },
    ],
  },
];

export const DIMENSIONS_BY_ID: Record<DimensionId, DimensionDefinition> = DIMENSIONS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<DimensionId, DimensionDefinition>
);

export function isScaleValue(value: unknown): value is ScaleValue {
  return value === 1 || value === 2 || value === 3 || value === 4 || value === 5;
}

export function isDimensionAnswered(response?: DimensionResponse): boolean {
  if (!response) return false;
  if (response.value !== undefined) return true;
  if (!response.details) return false;
  return Object.values(response.details).some((val) => {
    if (Array.isArray(val)) return val.length > 0;
    return typeof val === 'string' && val.trim().length > 0;
  });
}

export function hasAnyDailyAnswer(entry?: DailyEntry | Partial<Record<DimensionId, DimensionResponse>>): boolean {
  if (!entry) return false;
  const responses = 'responses' in entry ? entry.responses : entry;
  return Object.values(responses).some((res) => isDimensionAnswered(res));
}

export function getDimensionValueLabel(
  dimensionId: DimensionId,
  value: DimensionMainValue
): string {
  const def = DIMENSIONS_BY_ID[dimensionId];
  if (!def) return String(value);
  if (isScaleValue(value)) {
    return def.scaleOptions.find((o) => o.value === value)?.label ?? String(value);
  }
  return def.extraOptions.find((o) => o.value === value)?.label ?? String(value);
}

export const EVENT_CATEGORY_LABELS: Record<EventCategory, string> = {
  trabalho: 'Trabalho',
  relacionamento: 'Relacionamento',
  familia: 'Família',
  saude: 'Saúde',
  rotina: 'Rotina',
  conflito: 'Conflito',
  conquista: 'Conquista',
  estresse: 'Estresse',
  recuperacao: 'Recuperação',
  outro: 'Outro',
};

export const MEDICATION_STATUS_LABELS: Record<MedicationLogStatus, string> = {
  as_prescribed: 'Conforme prescrito',
  delayed: 'Atraso',
  missed: 'Esquecimento',
  not_taken: 'Não tomei',
  not_applicable: 'Não se aplica',
};
