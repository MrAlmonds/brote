// Vías, flebitis y bacteriemia por S. aureus con sus complicaciones (endocarditis, focos a distancia).
//
// Cadena que modela el motor:
//   vía periférica puesta → flebitis (local, con grado) → bacteriemia → endocarditis o foco a distancia.
//
// Verdad frente a vigilancia: lo real vive en `patient.lines`; lo que el jugador conoce vive en
// `state.lines.known` (signos locales que nota enfermería, hemocultivos y antibiograma, pruebas de imagen).
// Un tratamiento corto no cura una endocarditis que nadie ha diagnosticado: recae.
//
// Aleatoriedad: todo sale de generadores derivados de (semilla, paciente, tick), igual en la partida y en su
// contrafactual. No se toca ningún flujo con nombre: activar `lines` no altera el resto de sorteos.

import { clamp } from './math';
import { pay } from './accounting';
import type { Rng, RngStreams } from './rng';
import { TICKS_PER_DAY, daysToTicks } from './time';
import type {
  Action,
  BacteremiaCase,
  BacteremiaStage,
  ChainLink,
  KnownLines,
  LinesDef,
  ImagingTest,
  LinesState,
  Patient,
  PatientId,
  PatientLines,
  PeripheralLine,
  ScenarioDef,
  SimEvent,
  SimState,
  TherapyRegimen,
} from './types';

export function createLinesState(): LinesState {
  return {
    cultures: [],
    imaging: [],
    known: {},
    lineCare: { active: false, since: null },
    pressure: 0,
    needlessBroadDays: 0,
    nextId: 1,
  };
}

const between = (rng: Rng, r: { min: number; max: number }): number =>
  r.min + Math.round(rng.next() * (r.max - r.min));

const LINES_ACTIONS = new Set<Action['type']>([
  'removeLine',
  'setLineCare',
  'bloodCultures',
  'startTherapy',
  'orderImaging',
  'inspectLine',
]);

export const isLinesAction = (a: Action): boolean => LINES_ACTIONS.has(a.type);

export function knownLines(state: SimState, patientId: PatientId): KnownLines {
  const L = state.lines!;
  return (L.known[patientId] ??= {
    inspected: null,
    phlebitisSeenTick: null,
    organism: 'unknown',
    bloodstream: 'none',
    endocarditis: false,
    metastatic: false,
  });
}

/** Vía y estado inicial de un paciente que llega (sorteo propio: no altera los atributos del paciente). */
export function initialLines(
  def: LinesDef,
  streams: RngStreams,
  arrivalIndex: number,
  admittedTick: number,
  tick: number,
): PatientLines {
  const r = streams.derive(`lines:init:${arrivalIndex}`);
  const has = r.bernoulli(def.pvcAtAdmission);
  const span = Math.max(0, tick - admittedTick);
  const insertedTick = has ? admittedTick + Math.floor(r.next() * (span + 1)) : 0;
  const pvc: PeripheralLine | null = has ? { insertedTick, phlebitis: null } : null;
  const chain: ChainLink[] = has ? [{ tick: insertedTick, kind: 'lineInserted' }] : [];
  return { pvc, pvcRemovedTick: null, bacteremia: null, therapy: null, chain };
}

/** Días de curso pautados según lo que se sabe (una complicación conocida alarga el tratamiento). */
export function plannedCourseDays(def: LinesDef, known: KnownLines | undefined): number {
  return known && (known.endocarditis || known.metastatic)
    ? def.course.courseDays.complicated
    : def.course.courseDays.uncomplicated;
}

/** Eficacia del régimen sobre este microorganismo (0–1). */
export function regimenEfficacy(def: LinesDef, regimen: TherapyRegimen, resistant: boolean): number {
  if (resistant) return regimen === 'glycopeptide' ? 1 : 0;
  if (regimen === 'betalactam') return 1;
  return regimen === 'glycopeptide' ? def.course.glycopeptideOnSusceptible : def.course.broadOnSusceptible;
}

const colonizedByMission = (p: Patient, scenario: ScenarioDef): boolean => {
  const id = scenario.pathogens[0]?.id;
  const st = id ? p.carriage[id]?.status : undefined;
  return st === 'C' || st === 'I';
};

/** El catéter que causó la bacteriemia sigue puesto. Uno nuevo, en otro sitio, ya no es el foco. */
function focusInPlace(p: Patient, bc: BacteremiaCase): boolean {
  if (bc.focusRemovedTick !== null) return false;
  if (bc.source === 'cvc') return p.devices.cvc;
  const pvc = p.lines!.pvc;
  return pvc !== null && pvc.insertedTick <= bc.onsetTick;
}

const link = (p: Patient, tick: number, kind: ChainLink['kind'], detail?: string | number): void => {
  p.lines!.chain.push(detail === undefined ? { tick, kind } : { tick, kind, detail });
};

/** Hora del día en que se actualiza a cada paciente (repartido para que no pase todo a medianoche). */
const isMyHour = (p: Patient, tick: number): boolean => (tick + p.arrivalIndex) % TICKS_PER_DAY === 0;

function carePhase(state: SimState, tick: number): boolean {
  const c = state.lines!.lineCare;
  return c.active && c.since !== null && tick >= c.since + TICKS_PER_DAY;
}

/** Cada hora: actualización diaria de cada paciente en su hora, y entrega de resultados. */
export function linesHour(
  state: SimState,
  scenario: ScenarioDef,
  streams: RngStreams,
  tick: number,
  events: SimEvent[],
): void {
  const def = scenario.lines;
  const L = state.lines;
  if (!def || !L) return;
  if (tick > 0 && tick % TICKS_PER_DAY === 0) L.pressure *= 1 - def.pressure.decayPerDay;
  for (const id of Object.keys(state.patients).sort()) {
    const p = state.patients[id]!;
    if (!p.lines) continue;
    if (isMyHour(p, tick) && tick > p.admittedTick)
      dailyLines(state, scenario, def, streams, p, tick, events);
  }
  deliverLines(state, scenario, tick, events);
}

function dailyLines(
  state: SimState,
  scenario: ScenarioDef,
  def: LinesDef,
  streams: RngStreams,
  p: Patient,
  tick: number,
  events: SimEvent[],
): void {
  const lines = p.lines!;
  const L = state.lines!;
  const day = Math.floor(tick / TICKS_PER_DAY);
  const r = streams.deriveChance(`lines:${p.arrivalIndex}:${day}`);
  // Se sortean siempre los mismos números, en el mismo orden, para que el destino no dependa del estado.
  const u = Array.from({ length: 16 }, () => r.next());
  const care = carePhase(state, tick);
  const known = knownLines(state, p.id);

  // ── Ciclo de vida de la vía periférica ────────────────────────────────────────────────
  if (lines.pvc) {
    const removal = def.pvcRemovalPerDay * (care ? def.phlebitis.careRemovalMultiplier : 1);
    if (!lines.pvc.phlebitis && u[0]! < removal) {
      lines.pvc = null;
    }
  } else if (
    u[1]! < def.pvcNewPerDay &&
    (lines.pvcRemovedTick === null || tick - lines.pvcRemovedTick >= TICKS_PER_DAY)
  ) {
    lines.pvc = { insertedTick: tick, phlebitis: null };
    link(p, tick, 'lineInserted');
  }
  if (lines.pvc) {
    const pvc = lines.pvc;
    const days = Math.floor((tick - pvc.insertedTick) / TICKS_PER_DAY);
    if (!pvc.phlebitis) {
      const over = Math.max(0, days - def.dwellThresholdDays);
      const risk = clamp(
        def.phlebitis.perDay *
          (1 + def.phlebitis.perExtraDay * over) *
          (care ? 1 - def.phlebitis.careRiskReduction : 1),
        0,
        0.6,
      );
      if (u[2]! < risk) {
        const w = def.phlebitis.gradeWeights;
        const x = u[3]! * (w[0] + w[1] + w[2]);
        const grade = (x < w[0] ? 1 : x < w[0] + w[1] ? 2 : 3) as 1 | 2 | 3;
        pvc.phlebitis = { onsetTick: tick, grade, seen: false };
        state.stats.phlebitis++;
        if (over > 0) link(p, tick, 'lineLong', days);
        link(p, tick, 'phlebitis', grade);
      }
    } else {
      const ph = pvc.phlebitis;
      const seenFor = ph.seen && known.phlebitisSeenTick !== null ? tick - known.phlebitisSeenTick : 0;
      if (!care && seenFor >= TICKS_PER_DAY && u[14]! < def.phlebitis.removeSeenPerDay) {
        // Práctica habitual: la vía con signos ya vistos la acaba retirando enfermería, al día siguiente o más tarde.
        removeLineOf(p, 'pvc', tick);
      } else {
        if (ph.grade < 3 && u[4]! < def.phlebitis.worsenPerDay) ph.grade = (ph.grade + 1) as 2 | 3;
        const rec = care ? def.phlebitis.recognizeWithCarePerDay : def.phlebitis.recognizePerDay;
        const noticed = !ph.seen && u[5]! < clamp(rec * (1 + 0.4 * (ph.grade - 1)), 0, 1);
        if (noticed) {
          ph.seen = true;
          known.phlebitisSeenTick = tick;
          link(p, tick, 'phlebitisSeen', ph.grade);
        }
        if (ph.seen && care && u[14]! < def.phlebitis.removeSeenWithCarePerDay)
          // Con la revisión sistemática, verla y retirarla es el mismo gesto: no hace falta avisar a nadie.
          removeLineOf(p, 'pvc', tick);
        else if (noticed && ph.grade >= 2)
          // Un enrojecimiento leve se ve en la ficha de la cama; el aviso se guarda para los que preocupan.
          events.push({ type: 'phlebitisSeen', tick, patientId: p.id, bedId: p.bedId });
      }
    }
  }

  // ── Tratamiento: días cumplidos, presión antibiótica y paro del empírico ──────────────
  const bc = lines.bacteremia;
  let th = lines.therapy;
  if (th) {
    th.daysDone++;
    if (th.regimen !== 'betalactam') {
      L.pressure += def.pressure.perTherapyDay[th.regimen];
      if (th.regimen === 'broad') p.abx = { active: true, broad: true, days: p.abx.days };
      // Sin una bacteriemia por un microorganismo resistente en curso, el glicopéptido o el amplio espectro sobran.
      if (!(bc && bc.resolved === null && bc.resistant)) L.needlessBroadDays++;
    }
    if ((!bc || bc.resolved !== null) && th.daysDone >= def.course.empiricMaxDays) lines.therapy = null;
    // PROA revisa cada día los tratamientos: con un sensible conocido, pasa a un betalactámico.
    else if (
      state.modifiers.stewardship &&
      known.organism === 'susceptible' &&
      th.regimen !== 'betalactam' &&
      bc?.resolved === null
    )
      setTherapy(state, p, 'betalactam', tick);
    th = lines.therapy;
  }

  // ── Bacteriemia: aparición ───────────────────────────────────────────────────────────
  if (!bc) {
    const colonized = colonizedByMission(p, scenario);
    const cf = (colonized ? def.bacteremia.colonizedFactor : 1) * def.bacteremia.amplification;
    const ph = lines.pvc?.phlebitis;
    const hPvc = ph ? clamp(def.bacteremia.perDayByGrade[ph.grade - 1]! * cf, 0, 0.9) : 0;
    const hCvc = p.devices.cvc
      ? clamp(def.bacteremia.cvcPerDay * state.modifiers.bundleRisk.cvc * cf, 0, 0.9)
      : 0;
    const total = 1 - (1 - hPvc) * (1 - hCvc);
    if (total > 0 && u[6]! < total) {
      const source: 'pvc' | 'cvc' = u[7]! * total < hPvc || hCvc === 0 ? 'pvc' : 'cvc';
      const share = clamp(
        def.bacteremia.baseResistantShare + def.bacteremia.resistantSharePerPressure * L.pressure,
        0,
        def.bacteremia.maxResistantShare,
      );
      const resistant = colonized || u[8]! < share;
      startBacteremia(state, scenario, def, p, tick, source, resistant, u[9]!, u[10]!, events);
    }
    return;
  }
  if (bc.resolved !== null) return;

  // ── Bacteriemia: evolución diaria ────────────────────────────────────────────────────
  // Práctica habitual: con el Gram positivo, el equipo médico acaba retirando el catéter que la causó.
  if (
    known.bloodstream === 'confirmed' &&
    focusInPlace(p, bc) &&
    u[15]! < def.diagnosis.usualSourceControlPerDay
  )
    removeLineOf(p, bc.source, tick);
  const eff = th ? regimenEfficacy(def, th.regimen, bc.resistant) : 0;
  const focusPresent = focusInPlace(p, bc);
  if (!focusPresent && bc.focusRemovedTick === null) bc.focusRemovedTick = tick;
  const haz = (pair: { untreated: number; treated: number }) =>
    pair.untreated * (1 - eff) + pair.treated * eff;

  if (bc.clearedTick === null && th && eff > 0) {
    const clear = def.course.clearPerDay * eff * (focusPresent ? def.course.focusPresentFactor : 1);
    if (u[11]! < clear) bc.clearedTick = tick;
  }
  if (
    th &&
    eff === 0 &&
    bc.clearedTick === null &&
    lines.chain[lines.chain.length - 1]?.kind !== 'therapyIneffective'
  )
    link(p, tick, 'therapyIneffective', th.regimen);

  // Complicaciones: solo mientras hay bacteriemia sin limpiar, o si ya hay una complicación sin tratar.
  const active = bc.clearedTick === null;
  if (bc.stage === 'bacteremia' && active) {
    const seeding = focusPresent ? def.course.focusPresentComplicationFactor : 1;
    if (u[12]! < haz(def.course.toEndocarditisPerDay) * seeding) {
      toStage(state, p, bc, 'endocarditis', tick, events);
    } else if (u[13]! < haz(def.course.toMetastaticPerDay) * seeding) {
      toStage(state, p, bc, 'metastatic', tick, events);
    }
  }

  // Muerte por la bacteriemia: mucho más probable sin tratamiento eficaz, pero no nula con él. La complicación sin
  // curar sigue matando aunque la sangre esté limpia.
  const complicated = bc.stage !== 'bacteremia';
  const dying = active || complicated;
  if (dying && p.outcome !== 'death') {
    const mort = Math.max(
      active ? haz(def.course.deathPerDay) : 0,
      complicated ? haz(def.course.complicatedDeathPerDay) : 0,
    );
    const rd = streams.deriveChance(`lines:death:${p.arrivalIndex}:${day}`);
    if (rd.next() < mort) {
      p.outcome = 'death';
      p.attributableDeath = true;
      p.deathCause = {
        kind: 'infection',
        site: 'bloodstream',
        pathogen: scenario.pathogens[0]?.id ?? 'unknown',
      };
      p.plannedLeaveTick = tick + scenario.deterioration.warningHours + 1;
      bc.resolved = 'died';
      link(p, tick, 'death');
      return;
    }
  }

  // Fin del curso: cura si se completa y no hay nada sin diagnosticar; si no, recae.
  if (th && th.daysDone >= plannedCourseDays(def, known)) {
    const cleared = bc.clearedTick !== null;
    const stillComplicated = bc.stage !== 'bacteremia';
    const knownComplicated = known.endocarditis || known.metastatic;
    if (cleared && (!stillComplicated || knownComplicated)) {
      bc.resolved = 'cured';
      link(p, tick, 'cured');
      lines.therapy = null;
    } else {
      // Recaída: la sangre vuelve a ser positiva y hay que volver a tratar (si el jugador no ha hecho nada, sigue la fiebre).
      bc.relapses++;
      bc.clearedTick = null;
      bc.febrile = true;
      lines.therapy = null;
      link(p, tick, 'relapse', bc.relapses);
    }
  }
}

function toStage(
  state: SimState,
  p: Patient,
  bc: BacteremiaCase,
  stage: BacteremiaStage,
  tick: number,
  events: SimEvent[],
): void {
  bc.stage = stage;
  bc.stageTick = tick;
  if (stage === 'endocarditis') state.stats.endocarditis++;
  else if (stage === 'metastatic') state.stats.metastatic++;
  link(p, tick, stage === 'endocarditis' ? 'endocarditis' : 'metastatic');
  events.push({ type: 'bacteremiaStage', tick, patientId: p.id, stage });
}

function startBacteremia(
  state: SimState,
  scenario: ScenarioDef,
  def: LinesDef,
  p: Patient,
  tick: number,
  source: 'pvc' | 'cvc',
  resistant: boolean,
  feverU: number,
  losU: number,
  events: SimEvent[],
): void {
  const lines = p.lines!;
  lines.bacteremia = {
    onsetTick: tick,
    source,
    resistant,
    stage: 'bacteremia',
    stageTick: tick,
    focusRemovedTick: null,
    clearedTick: null,
    febrile: feverU < def.course.feverProb,
    resolved: null,
    relapses: 0,
  };
  if (lines.therapy) lines.therapy.daysDone = 0;
  state.stats.bacteremias++;
  link(p, tick, 'bacteremia', source);
  events.push({ type: 'bacteremiaOnset', tick, patientId: p.id, source, resistant });
  // La bacteriemia alarga la estancia (y no se da el alta mientras siga sin resolverse).
  const extra = Math.max(
    TICKS_PER_DAY,
    daysToTicks(
      Math.exp(
        Math.log(def.bacteremia.extraLos.medianDays) + def.bacteremia.extraLos.sigma * (losU - 0.5) * 3.4,
      ),
    ),
  );
  p.plannedLeaveTick += extra;
  // Una colonización por el microorganismo de la misión pasa a infección: así cuenta en la vigilancia habitual
  // y el laboratorio la busca por el cauce de siempre.
  const p0 = scenario.pathogens[0];
  const ps = p0 ? p.carriage[p0.id] : undefined;
  if (p0 && ps && ps.status === 'C') {
    ps.status = 'I';
    ps.sinceTick = tick;
    ps.infectedTick = tick;
    ps.site = 'bloodstream';
    events.push({ type: 'infection', tick, patientId: p.id, pathogen: p0.id, site: 'bloodstream' });
  }
  state.stats.infections++;
}

/** Entrega los resultados de hemocultivos y pruebas cuyo momento ha llegado. */
function deliverLines(state: SimState, scenario: ScenarioDef, tick: number, events: SimEvent[]): void {
  const L = state.lines!;
  const def = scenario.lines!;
  for (const c of L.cultures) {
    const p = state.patients[c.patientId];
    const k = knownLines(state, c.patientId);
    if (c.gramTick === tick) {
      if (c.positive) k.bloodstream = 'confirmed';
      else if (k.bloodstream === 'confirmed') k.bloodstream = 'cleared';
      else if (k.bloodstream === 'suspected') k.bloodstream = 'none';
      if (p) {
        events.push({
          type: 'bloodCultureResult',
          tick,
          patientId: c.patientId,
          bedId: p.bedId,
          result: c.positive ? 'positive' : 'negative',
          organism: null,
        });
        if (p.lines) link(p, tick, 'gram', c.positive ? 1 : 0);
        // Práctica habitual: un Gram positivo se trata ya, con glicopéptido, sin esperar al antibiograma.
        if (c.positive && def.diagnosis.usualEmpiricOnGram && p.lines && !p.lines.therapy) {
          p.lines.therapy = { regimen: 'glycopeptide', sinceTick: tick, daysDone: 0 };
          link(p, tick, 'therapyStarted', 'glycopeptide');
        }
      }
    }
    if (c.positive && c.antibiogramTick === tick) {
      // Los controles que siguen positivos repiten el mismo antibiograma: solo es noticia la primera vez.
      const news = k.organism === 'unknown';
      k.organism = c.resistant ? 'resistant' : 'susceptible';
      if (p && news) {
        events.push({
          type: 'bloodCultureResult',
          tick,
          patientId: c.patientId,
          bedId: p.bedId,
          result: 'antibiogram',
          organism: k.organism,
        });
        if (p.lines) link(p, tick, 'antibiogram', c.resistant ? 'MRSA' : 'MSSA');
      }
    }
  }
  for (const o of L.imaging) {
    if (o.resultTick !== tick) continue;
    const p = state.patients[o.patientId];
    const k = knownLines(state, o.patientId);
    if (o.positive) {
      if (o.test === 'imaging') k.metastatic = true;
      else k.endocarditis = true;
    }
    if (p) {
      events.push({
        type: 'imagingResult',
        tick,
        patientId: o.patientId,
        bedId: p.bedId,
        test: o.test,
        positive: o.positive,
      });
      if (p.lines) link(p, tick, 'imaging', `${o.test}:${o.positive ? 1 : 0}`);
    }
  }
}

/** Toma de hemocultivos (por el jugador o por la sospecha clínica habitual). */
export function takeCultures(
  state: SimState,
  def: LinesDef,
  streams: RngStreams,
  p: Patient,
  tick: number,
  by: 'player' | 'clinical',
): void {
  const L = state.lines!;
  const r = streams.deriveChance(`lines:cx:${p.arrivalIndex}:${tick}`);
  const bc = p.lines?.bacteremia;
  const carrying = !!bc && bc.resolved !== 'died' && bc.clearedTick === null;
  const positive = carrying && r.bernoulli(def.diagnosis.sensitivity);
  const gramTick = tick + between(r, def.diagnosis.gramTurnaround);
  const antibiogramTick = gramTick + between(r, def.diagnosis.antibiogramExtra);
  L.cultures.push({
    id: `H${String(L.nextId++).padStart(4, '0')}`,
    patientId: p.id,
    takenTick: tick,
    positive,
    resistant: bc?.resistant ?? false,
    gramTick,
    antibiogramTick,
    by,
  });
  const k = knownLines(state, p.id);
  if (k.bloodstream === 'none') k.bloodstream = 'suspected';
  if (p.lines) link(p, tick, 'cultureOrdered', by);
}

/** Último hemocultivo pedido a un paciente. */
function lastCulture(L: LinesState, patientId: PatientId): LinesState['cultures'][number] | null {
  for (let i = L.cultures.length - 1; i >= 0; i--)
    if (L.cultures[i]!.patientId === patientId) return L.cultures[i]!;
  return null;
}

/** Sospecha clínica habitual: a veces se piden hemocultivos sin que el jugador diga nada. Una vez por paciente y día. */
export function clinicalCultureHour(
  state: SimState,
  scenario: ScenarioDef,
  streams: RngStreams,
  tick: number,
): void {
  const def = scenario.lines;
  if (!def || !state.lines) return;
  for (const id of Object.keys(state.patients).sort()) {
    const p = state.patients[id]!;
    const bc = p.lines?.bacteremia;
    if (!bc || bc.resolved !== null) continue;
    if ((tick + p.arrivalIndex) % TICKS_PER_DAY !== 12) continue;
    const k = state.lines.known[id];
    // Con una muestra en marcha no se pide otra; con la bacteriemia confirmada, controles cada 48 h hasta que
    // la sangre se limpie.
    const last = lastCulture(state.lines, id);
    if (last && last.gramTick > tick) continue;
    if (last && k?.bloodstream === 'confirmed' && tick - last.takenTick < 2 * TICKS_PER_DAY) continue;
    if (k?.bloodstream === 'cleared' && bc.clearedTick !== null) continue;
    const f =
      (k && k.phlebitisSeenTick !== null ? def.diagnosis.afterPhlebitisFactor : 1) *
      (bc.febrile ? 1 : def.diagnosis.afebrileFactor);
    const r = streams.deriveChance(`lines:sus:${p.arrivalIndex}:${tick}`);
    if (r.next() < clamp(def.diagnosis.clinicalCulturePerDay * f, 0, 1))
      takeCultures(state, def, streams, p, tick, 'clinical');
  }
}

/** Escalar los cuidados de quien empeora: hemocultivos y un empírico si no tenía tratamiento. */
export function linesEscalation(
  state: SimState,
  scenario: ScenarioDef,
  streams: RngStreams,
  p: Patient,
  tick: number,
): void {
  const def = scenario.lines;
  if (!def || !state.lines || !p.lines) return;
  takeCultures(state, def, streams, p, tick, 'player');
  if (!p.lines.therapy) {
    p.lines.therapy = { regimen: 'glycopeptide', sinceTick: tick, daysDone: 0 };
    link(p, tick, 'therapyStarted', 'glycopeptide');
  }
}

/** Una muerte por bacteriemia evitada con la escalada: el caso vuelve a estar abierto. */
export function linesRescued(p: Patient): void {
  const bc = p.lines?.bacteremia;
  if (bc && bc.resolved === 'died') bc.resolved = null;
}

/** Pide una prueba de imagen (el resultado se decide ahora, con la sensibilidad de la prueba; se ve más tarde). */
export function placeImaging(
  state: SimState,
  def: LinesDef,
  streams: RngStreams,
  p: Patient,
  test: ImagingTest,
  tick: number,
): void {
  const L = state.lines!;
  const r = streams.deriveChance(`lines:img:${p.arrivalIndex}:${tick}`);
  const bc = p.lines?.bacteremia;
  const target: BacteremiaStage = test === 'imaging' ? 'metastatic' : 'endocarditis';
  const positive =
    !!bc &&
    bc.stage === target &&
    bc.resolved !== 'died' &&
    r.bernoulli(def.diagnosis.imagingSensitivity[test]);
  L.imaging.push({
    id: `I${String(L.nextId++).padStart(4, '0')}`,
    patientId: p.id,
    test,
    orderedTick: tick,
    resultTick: tick + Math.max(1, between(r, def.diagnosis.imagingTurnaround[test])),
    positive,
  });
}

/**
 * Pone un tratamiento. Al cambiar de régimen los días ya dados cuentan (desescalar no alarga el curso), salvo que se
 * sepa que lo anterior no cubría: un betalactámico sobre un resistente.
 */
export function setTherapy(state: SimState, p: Patient, regimen: TherapyRegimen, tick: number): void {
  if (!p.lines) return;
  const prev = p.lines.therapy;
  const wasted = knownLines(state, p.id).organism === 'resistant' && prev?.regimen !== 'glycopeptide';
  p.lines.therapy = { regimen, sinceTick: tick, daysDone: prev && !wasted ? prev.daysDone : 0 };
  link(p, tick, 'therapyStarted', regimen);
}

/** Retira la vía periférica o el catéter central. */
export function removeLineOf(p: Patient, line: 'pvc' | 'cvc', tick: number): void {
  if (!p.lines) return;
  if (line === 'pvc') {
    p.lines.pvc = null;
    p.lines.pvcRemovedTick = tick;
  } else p.devices.cvc = false;
  link(p, tick, 'lineRemoved', line);
}

/** Acciones del jugador sobre las vías. Devuelve el motivo de rechazo o null. */
export function applyLinesAction(
  state: SimState,
  scenario: ScenarioDef,
  action: Action,
  streams: RngStreams,
  tick: number,
  events: SimEvent[],
): string | null {
  const def = scenario.lines;
  const L = state.lines;
  if (!def || !L) return 'noLines';
  switch (action.type) {
    case 'setLineCare': {
      if (action.enabled === L.lineCare.active) return 'noChange';
      if (action.enabled) {
        const why = pay(state, scenario, def.costs.lineCarePerWeek, 'lineCare');
        if (why) return why;
        L.lineCare = { active: true, since: tick };
      } else L.lineCare = { active: false, since: null };
      return null;
    }
    case 'removeLine': {
      const p = state.patients[action.patientId];
      if (!p?.lines) return 'unknownPatient';
      if (action.line === 'pvc' ? !p.lines.pvc : !p.devices.cvc) return 'noLine';
      const why = pay(state, scenario, def.costs.removeLine, 'removeLine');
      if (why) return why;
      removeLineOf(p, action.line, tick);
      return null;
    }
    case 'inspectLine': {
      const p = state.patients[action.patientId];
      const pvc = p?.lines?.pvc;
      if (!p?.lines) return 'unknownPatient';
      if (!pvc) return 'noLine';
      const k = knownLines(state, p.id);
      const again = k.inspected && k.inspected.tick >= pvc.insertedTick;
      if (again && tick - k.inspected!.tick < TICKS_PER_DAY / 2) return 'alreadyChecked';
      const why = pay(state, scenario, scenario.bedside.costs.inspectLine, 'inspectLine');
      if (why) return why;
      const ph = pvc.phlebitis;
      k.inspected = { tick, grade: ph?.grade ?? 0 };
      if (ph && !ph.seen) {
        ph.seen = true;
        k.phlebitisSeenTick = tick;
        link(p, tick, 'phlebitisSeen', ph.grade);
      }
      events.push({ type: 'lineInspected', tick, patientId: p.id, bedId: p.bedId, grade: k.inspected.grade });
      return null;
    }
    case 'bloodCultures': {
      const p = state.patients[action.patientId];
      if (!p?.lines) return 'unknownPatient';
      if (L.cultures.some((c) => c.patientId === p.id && tick - c.takenTick < TICKS_PER_DAY / 2))
        return 'alreadyOrdered';
      const why = pay(state, scenario, def.costs.bloodCultures, 'bloodCultures');
      if (why) return why;
      takeCultures(state, def, streams, p, tick, 'player');
      return null;
    }
    case 'startTherapy': {
      const p = state.patients[action.patientId];
      if (!p?.lines) return 'unknownPatient';
      if (p.lines.therapy?.regimen === action.regimen) return 'noChange';
      const why = pay(state, scenario, def.costs.startTherapy, 'therapy');
      if (why) return why;
      setTherapy(state, p, action.regimen, tick);
      return null;
    }
    case 'orderImaging': {
      const p = state.patients[action.patientId];
      if (!p?.lines) return 'unknownPatient';
      if (L.imaging.some((o) => o.patientId === p.id && o.test === action.test && o.resultTick > tick))
        return 'alreadyOrdered';
      const why = pay(state, scenario, def.costs.imaging[action.test], `imaging:${action.test}`);
      if (why) return why;
      placeImaging(state, def, streams, p, action.test, tick);
      return null;
    }
    default:
      return 'unknownAction';
  }
}

/** Renovación semanal: la revisión sistemática de las vías consume horas de PCI. */
export function linesWeeklyCommit(
  state: SimState,
  scenario: ScenarioDef,
  commit: (cost: { euros: number; hours: number }, item: string, stop: () => void) => void,
): void {
  const def = scenario.lines;
  const L = state.lines;
  if (!def || !L || !L.lineCare.active) return;
  commit(def.costs.lineCarePerWeek, 'lineCare', () => (L.lineCare = { active: false, since: null }));
}
