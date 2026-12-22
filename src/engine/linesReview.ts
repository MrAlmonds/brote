// Informe de las bacteriemias: la cadena de eslabones de cada caso y los puntos donde se podía haber cortado.
// Aquí SÍ se usa la verdad: es el debrief. Es una función pura sobre el estado final.

import { TICKS_PER_DAY } from './time';
import type {
  BacteremiaStage,
  ChainLink,
  PatientLines,
  ScenarioDef,
  SimState,
  TherapyRegimen,
} from './types';

const DAYS_PER_MONTH = 30.4;
/** A partir de aquí el retraso del tratamiento eficaz se paga con vidas: OR 3,8 de muerte (PMID 12766837). */
const LATE_THERAPY_TICKS = 45;

export type Breakpoint =
  /** La vía llevaba más días de los recomendados cuando apareció la flebitis. */
  | { kind: 'longDwell'; days: number }
  /** Pasaron días entre la flebitis y el momento en que alguien la vio. */
  | { kind: 'lateSigns'; days: number }
  /** La flebitis nunca se vio antes de la bacteriemia. */
  | { kind: 'neverSeen' }
  /** Se vieron los signos y la vía siguió puesta hasta la bacteriemia. */
  | { kind: 'signsIgnored'; days: number }
  /** Pasaron días entre la bacteriemia y los primeros hemocultivos. */
  | { kind: 'lateCulture'; days: number }
  /** Pasaron días entre la bacteriemia y el primer tratamiento (o no hubo). */
  | { kind: 'lateTherapy'; days: number | null }
  /** Un tratamiento que no cubría el microorganismo. */
  | { kind: 'wrongRegimen'; regimen: TherapyRegimen }
  /** Glicopéptido o amplio espectro mantenidos sobre un sensible. */
  | { kind: 'needlessBroad' }
  /** El foco (la vía) siguió puesto días después de la bacteriemia. */
  | { kind: 'focusKept'; days: number | null }
  /** Una endocarditis o un foco a distancia que nadie llegó a diagnosticar. */
  | { kind: 'missedComplication'; stage: BacteremiaStage }
  /** El curso se acabó antes de tiempo y la bacteriemia recayó. */
  | { kind: 'shortCourse'; relapses: number };

export interface CaseChain {
  patientId: string;
  source: 'pvc' | 'cvc';
  resistant: boolean;
  finalStage: BacteremiaStage;
  outcome: 'cured' | 'died' | 'ongoing';
  links: ChainLink[];
  breakpoints: Breakpoint[];
}

export interface LinesReview {
  phlebitis: number;
  bacteremias: number;
  endocarditis: number;
  metastatic: number;
  deaths: number;
  cured: number;
  ongoing: number;
  relapses: number;
  /** Días de glicopéptido o amplio espectro que no hacían falta. */
  needlessBroadDays: number;
  /** Presión antibiótica al terminar (la que empuja las resistencias). */
  pressure: number;
  /** Cuánto se ha exagerado la frecuencia y cada cuántos meses vería un caso una planta así en la realidad. */
  reality: { amplification: number; monthsPerCase: number };
  cases: CaseChain[];
}

const days = (from: number, to: number) => Math.max(0, Math.floor((to - from) / TICKS_PER_DAY));

function breakpointsOf(l: PatientLines): Breakpoint[] {
  const bc = l.bacteremia!;
  const links = l.chain;
  const first = (kind: ChainLink['kind'], from = -Infinity) =>
    links.find((c) => c.kind === kind && c.tick >= from);
  const out: Breakpoint[] = [];
  const onset = bc.onsetTick;

  if (bc.source === 'pvc') {
    const dwell = [...links].reverse().find((c) => c.kind === 'lineLong' && c.tick <= onset);
    if (dwell) out.push({ kind: 'longDwell', days: Number(dwell.detail ?? 0) });
    const ph = [...links].reverse().find((c) => c.kind === 'phlebitis' && c.tick <= onset);
    const seen = ph && links.find((c) => c.kind === 'phlebitisSeen' && c.tick >= ph.tick && c.tick <= onset);
    if (ph && !seen) out.push({ kind: 'neverSeen' });
    else if (ph && seen) {
      const late = days(ph.tick, seen.tick);
      if (late >= 2) out.push({ kind: 'lateSigns', days: late });
      const gone = links.find((c) => c.kind === 'lineRemoved' && c.tick >= seen.tick && c.tick <= onset);
      if (!gone) out.push({ kind: 'signsIgnored', days: days(seen.tick, onset) });
    }
  }

  const cx = first('cultureOrdered', onset);
  if (cx && days(onset, cx.tick) >= 1) out.push({ kind: 'lateCulture', days: days(onset, cx.tick) });
  const tx = first('therapyStarted', onset);
  if (!tx) out.push({ kind: 'lateTherapy', days: null });
  else if (tx.tick - onset > LATE_THERAPY_TICKS)
    out.push({ kind: 'lateTherapy', days: Math.max(2, days(onset, tx.tick)) });

  const bad = links.find((c) => c.kind === 'therapyIneffective' && c.tick >= onset);
  if (bad) out.push({ kind: 'wrongRegimen', regimen: bad.detail as TherapyRegimen });
  const abg = links.find((c) => c.kind === 'antibiogram');
  const lastTx = [...links].reverse().find((c) => c.kind === 'therapyStarted');
  if (
    abg?.detail === 'MSSA' &&
    lastTx &&
    lastTx.detail !== 'betalactam' &&
    lastTx.tick >= (abg?.tick ?? 0) - 24 * 3
  )
    out.push({ kind: 'needlessBroad' });

  const removed = links.find((c) => c.kind === 'lineRemoved' && c.tick >= onset && c.detail === bc.source);
  if (!removed) out.push({ kind: 'focusKept', days: null });
  else if (days(onset, removed.tick) >= 2) out.push({ kind: 'focusKept', days: days(onset, removed.tick) });

  if (bc.stage !== 'bacteremia') {
    const found = links.some(
      (c) => c.kind === 'imaging' && typeof c.detail === 'string' && c.detail.endsWith(':1'),
    );
    if (!found) out.push({ kind: 'missedComplication', stage: bc.stage });
  }
  if (bc.relapses > 0) out.push({ kind: 'shortCourse', relapses: bc.relapses });
  return out;
}

/** Null si el escenario no modela las vías. */
export function reviewLines(state: SimState, scenario: ScenarioDef): LinesReview | null {
  if (!state.lines || !scenario.lines) return null;
  const all = [...Object.values(state.patients), ...state.departed];
  const census = state.tick > 0 ? state.stats.patientTicks / state.tick : Object.keys(state.patients).length;
  const cases: CaseChain[] = [];
  for (const p of all) {
    const l = p.lines;
    const bc = l?.bacteremia;
    if (!l || !bc) continue;
    cases.push({
      patientId: p.id,
      source: bc.source,
      resistant: bc.resistant,
      finalStage: bc.stage,
      outcome: bc.resolved === 'cured' ? 'cured' : bc.resolved === 'died' ? 'died' : 'ongoing',
      links: structuredClone(l.chain),
      breakpoints: breakpointsOf(l),
    });
  }
  cases.sort((a, b) => (a.links[0]?.tick ?? 0) - (b.links[0]?.tick ?? 0));
  return {
    phlebitis: state.stats.phlebitis,
    bacteremias: state.stats.bacteremias,
    endocarditis: state.stats.endocarditis,
    metastatic: state.stats.metastatic,
    deaths: cases.filter((c) => c.outcome === 'died').length,
    cured: cases.filter((c) => c.outcome === 'cured').length,
    ongoing: cases.filter((c) => c.outcome === 'ongoing').length,
    relapses: cases.filter((c) => c.breakpoints.some((b) => b.kind === 'shortCourse')).length,
    needlessBroadDays: state.lines.needlessBroadDays,
    pressure: Math.round(state.lines.pressure),
    reality: {
      amplification: scenario.lines.bacteremia.amplification,
      monthsPerCase: Math.round(
        1000 / (scenario.lines.bacteremia.publishedPer1000PatientDays * Math.max(1, census) * DAYS_PER_MONTH),
      ),
    },
    cases,
  };
}
