// Dianas de calibración por escenario. Cada intervalo sale de una fuente comprobada en PubMed
// (PMID; detalle en REFERENCES.md). Los intervalos son deliberadamente anchos: los estudios
// miden poblaciones, definiciones y periodos distintos a los de la unidad sintética del juego.

export type Metric =
  | 'acqPer1000'
  | 'importPrevalence'
  | 'infectedFraction'
  | 'daysToAcquisition'
  | 'daysColonizedToInfection'
  | 'hygieneCompliance'
  | 'lateFraction'
  | 'ssiPer100';

/** Métricas de la cadena de las vías: se suman los recuentos de todas las partidas antes de dividir. */
export type LineMetric =
  | 'lineUse'
  | 'phlebitisPer1000'
  | 'phlebitisPer100'
  | 'lineSigns'
  | 'pvcBacteremia'
  | 'cvcBacteremia'
  | 'late72'
  | 'complicated'
  | 'endocarditis'
  | 'deaths30'
  | 'careLessPhlebitis'
  | 'careLessBacteremia';

export interface Target<M extends string = Metric> {
  metric: M;
  label: string;
  min: number;
  max: number;
  source: string;
}

const HAND_HYGIENE: Target = {
  metric: 'hygieneCompliance',
  label: 'Cumplimiento de higiene de manos',
  // Mediana del 40 % en 96 estudios, más baja en UCI y antes del contacto.
  min: 0.3,
  max: 0.5,
  source: 'PMID 20088678',
};

export const CALIBRATION_TARGETS: Record<string, Target[]> = {
  'uci-kpc': [
    {
      metric: 'acqPer1000',
      label: 'Adquisiciones por 1.000 pacientes-día',
      // MURAN-UCI: 1,3 por 100 pacientes-día de BGN multirresistentes (cota superior para EPC);
      // Hayden 2015: ~4 por 100 pacientes-semana (≈ 5,7 por 1.000) con KPC endémica.
      min: 5,
      max: 13,
      source: 'PMID 41451987, 25537877',
    },
    {
      metric: 'importPrevalence',
      label: 'Colonizados al ingreso',
      // MURAN-UCI: 2,9 % llega colonizado por BGN multirresistentes (incluye no productores de carbapenemasa).
      min: 0.005,
      max: 0.029,
      source: 'PMID 41451987',
    },
    {
      metric: 'infectedFraction',
      label: 'Colonizados que se infectan',
      // Revisión sistemática: 16,5 %; en UCI, 48 bacteriemias en 226 colonizados (21 %).
      min: 0.12,
      max: 0.22,
      source: 'PMID 26899297, 30688629',
    },
    // Días hasta colonizarse: no se usa como diana. PMID 30688629 da una mediana de 8 días en una cohorte de
    // estancias largas; con la estancia mediana de 4 días de esta UCI la cifra no es comparable.
    {
      metric: 'daysColonizedToInfection',
      label: 'Días de colonización a infección (mediana)',
      // Mediana de 4 días de la colonización a la bacteriemia.
      min: 2,
      max: 8,
      source: 'PMID 30688629',
    },
    HAND_HYGIENE,
  ],
  'medicina-sarm': [
    {
      metric: 'acqPer1000',
      label: 'Adquisiciones por 1.000 pacientes-día',
      // Plantas de medicina y cirugía con SARM endémico: 2,6–2,8 por 1.000 pacientes-día expuestos
      // (con un programa de control ya en marcha; sin él cabe esperar algo más).
      min: 1.5,
      max: 6,
      source: 'PMID 24836438',
    },
    {
      metric: 'infectedFraction',
      label: 'Colonizados que se infectan durante el ingreso',
      // Fuera de UCI, el 5,5–7 % de los colonizados se infecta antes del alta o en los 180 días siguientes, y
      // en torno al 61–64 % de esas infecciones son posteriores al alta → ≈ 2–3 % durante el ingreso.
      min: 0.015,
      max: 0.05,
      source: 'PMID 30107401',
    },
    HAND_HYGIENE,
  ],
  'geriatria-cdiff': [
    {
      metric: 'importPrevalence',
      label: 'Portadores al ingreso',
      // Metaanálisis: 8,1 % (IC 95 % 5,7–11,1 %) de portadores de cepas toxigénicas al ingreso.
      min: 0.057,
      max: 0.111,
      source: 'PMID 25732416',
    },
    {
      metric: 'infectedFraction',
      label: 'Portadores que desarrollan infección',
      // Riesgo de infección en los colonizados al ingreso: 21,8 % (IC 95 % 7,9–40,1 %).
      min: 0.1,
      max: 0.35,
      source: 'PMID 25732416',
    },
    HAND_HYGIENE,
  ],
  'cirugia-isq': [
    {
      metric: 'lateFraction',
      label: 'ISQ que aparecen tras el alta',
      // Revisión sistemática (55 estudios): el 60,1 % de las ISQ aparece tras el alta (rango 13,5–94,8 %).
      min: 0.4,
      max: 0.8,
      source: 'PMID 27463235',
    },
    {
      metric: 'ssiPer100',
      label: 'ISQ por S. aureus por 100 ingresos',
      // El 9,9 % de las operaciones acaba en ISQ por cualquier microorganismo (55 estudios). S. aureus es solo
      // una parte, así que el modelo debe quedar por debajo; el mínimo es de diseño (que haya casos que vigilar).
      min: 1,
      max: 9.9,
      source: 'PMID 27463235',
    },
    HAND_HYGIENE,
  ],
  'onco-aspergillus': [
    // Sin diana de incidencia: la aspergilosis nosocomial se describe por brotes, no por tasas
    // comparables con una planta sintética de doce semanas (PMID 16713019). Lo que sí se compara es
    // la higiene de manos, que vale para cualquier planta.
    HAND_HYGIENE,
  ],
};

/** Vías y bacteriemia por catéter (escenarios con `lines`). Las tasas de bacteriemia se comparan sin la amplificación. */
export const LINE_TARGETS: Target<LineMetric>[] = [
  {
    metric: 'lineUse',
    label: 'Ingresados con vía periférica un día cualquiera',
    // 47 servicios españoles de medicina interna: 81,9 % con catéter y el 95,4 % de los catéteres, periféricos (≈ 78 %).
    min: 0.7,
    max: 0.85,
    source: 'PMID 25824558',
  },
  {
    metric: 'phlebitisPer1000',
    label: 'Flebitis por 1.000 días de vía',
    // 37,9 (IC 95 % 24,5–51,4) antes de un programa y 48,6 (46,1–51,2) después, en un hospital español.
    min: 24.5,
    max: 51.4,
    source: 'PMID 23084473',
  },
  {
    metric: 'phlebitisPer100',
    label: 'Flebitis por 100 vías',
    // 23,3 (IC 95 % 16,4–30,1) antes del programa; 19,3 en los estudios con definición; 20,1; 30,7.
    min: 12,
    max: 31,
    source: 'PMID 23084473, 33016412, 28045921, 31547791',
  },
  {
    metric: 'lineSigns',
    label: 'Vías con signos locales un día cualquiera',
    // 5,0 % en medicina interna en España y 10 % en 51 países.
    min: 0.05,
    max: 0.1,
    source: 'PMID 25824558, 29813140',
  },
  {
    metric: 'pvcBacteremia',
    label: 'Bacteriemias por vía periférica y S. aureus por 1.000 pacientes-día (sin amplificar)',
    // 0,19 por cualquier germen, 53 % por S. aureus (≈ 0,10); en otra serie, 0,07 antes del programa.
    min: 0.06,
    max: 0.15,
    source: 'PMID 17719678, 29928942',
  },
  {
    metric: 'cvcBacteremia',
    label: 'Bacteriemias por catéter central y S. aureus por 1.000 días de catéter (sin amplificar)',
    // 2,7 por 1.000 días de catéter no tunelizado, el 33 % por S. aureus (≈ 0,9).
    min: 0.5,
    max: 1.2,
    source: 'PMID 16970212, 17719678',
  },
  {
    metric: 'late72',
    label: 'Bacteriemias por vía periférica pasadas las 72 h',
    // 61,8 % en 11 hospitales catalanes; tiempo medio de 4,9 días desde la inserción.
    min: 0.5,
    max: 0.72,
    source: 'PMID 23130638, 17719678',
  },
  {
    metric: 'endocarditis',
    label: 'Bacteriemias que acaban en endocarditis',
    // 7 % de las nosocomiales; 8,3 % en cuatro países; 11,0 % y 13 % en otras dos cohortes.
    min: 0.04,
    max: 0.13,
    source: 'PMID 25810284, 24247070, 26916042',
  },
  {
    metric: 'complicated',
    label: 'Bacteriemias con endocarditis o foco a distancia',
    // 13 % de complicaciones hematógenas en 324 bacteriemias por catéter; 7 % de complicadas por vía periférica.
    min: 0.07,
    max: 0.17,
    source: 'PMID 15714415, 17719678',
  },
  {
    metric: 'deaths30',
    label: 'Mortalidad por cualquier causa a los 30 días de la bacteriemia',
    // 18,1 % (IC 95 % 16,3–20,0) al mes desde 2011; 13,2 % por vía periférica; 22,0 % en las nosocomiales en España.
    min: 0.13,
    max: 0.22,
    source: 'PMID 35339678, 29928942, 33961992',
  },
  {
    metric: 'careLessPhlebitis',
    label: 'Revisión sistemática: reducción de flebitis por 100 vías',
    // De 23,3 a 12,1 por 100 vías: −48 % en un hospital español.
    min: 0.35,
    max: 0.6,
    source: 'PMID 23084473',
  },
  {
    metric: 'careLessBacteremia',
    label: 'Revisión sistemática: reducción de bacteriemias por vía periférica',
    // De 1,17 a 0,36 por 10.000 pacientes-día (−69 %) en 13 años de programa.
    min: 0.5,
    max: 0.8,
    source: 'PMID 29928942',
  },
];
