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

export interface Target {
  metric: Metric;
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
};
