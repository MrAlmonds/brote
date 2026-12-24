// Eventos con diálogo (SPEC §3.8): guionizados, aleatorios y condicionales.
//
// - Cada día a las 9:00 se comprueba si se dispara algún evento. Los sorteos usan generadores derivados
//   de (semilla, evento, día), así que un evento aleatorio ocurre el mismo día en la partida y en el
//   contrafactual, decida lo que decida el jugador.
// - Un evento abre un diálogo con 2–3 opciones. Si nadie decide en 48 h se aplica la opción por defecto
//   (la que corresponde a "no intervenir"): el contrafactual sin acciones usa siempre esas.
// - El texto vive en i18n (`events.<id>.*`); aquí solo hay ids, cifras y consecuencias.

import { adjustMeter, admissionBeds, charge, canAfford, communicationJustified, isCohortBed } from './levers';
import { orderScreening, requestTyping } from './lab';
import { knownLines, placeImaging, removeLineOf, setTherapy, takeCultures } from './lines';
import type { RngStreams } from './rng';
import { DAYS_PER_WEEK, dayOf, hourOf, TICKS_PER_DAY } from './time';
import { handHygieneCompliance } from './transmission';
import type { Cost, Dialog, EventId, ScenarioDef, SimEvent, SimState, TempEffect } from './types';

export const EVENT_CHECK_HOUR = 9;
export const LEAK_CHECK_HOUR = 12;
export const DIALOG_TIMEOUT_TICKS = 48;
/** Numeración de los pacientes que no llegan por el proceso normal (no altera la de los demás). */
export const TRANSFER_INDEX_BASE = 900_000;
export const EXTRA_INDEX_BASE = 800_000;

interface Ctx {
  state: SimState;
  scenario: ScenarioDef;
  tick: number;
  events: SimEvent[];
  streams?: RngStreams;
}

interface EventSpec {
  options: readonly string[];
  defaultOption: string;
  /** Lo que cuesta elegir una opción. Sin recursos no se puede elegir (el aviso sigue abierto). */
  costs?: Partial<Record<string, Cost>>;
  /** Se ejecuta al abrir el diálogo (p. ej. la rotura de stock ya está pasando). Devuelve datos para el texto. */
  onOpen?(ctx: Ctx): Record<string, number | string>;
  resolve(ctx: Ctx, option: string, dialog: Dialog): void;
  /** Solo puede aparecer si se cumple (p. ej. hay un portador conocido). Se mira con lo que sabe la unidad. */
  requires?(state: SimState): boolean;
}

/** Primera cama (por orden) con un portador conocido ingresado: lo que sabe la unidad, no la verdad. */
function knownCarrierBed(state: SimState): { bedId: string; patientId: string } | null {
  for (const b of state.beds) {
    if (!b.patientId) continue;
    const k = state.lab.known[b.patientId];
    if (k && Object.values(k.status).some((x) => x === 'colonized' || x === 'infected'))
      return { bedId: b.id, patientId: b.patientId };
  }
  return null;
}

/** Personal de baja ahora mismo (gripe). */
function absentNow(state: SimState): string[] {
  return Object.entries(state.absentStaff)
    .filter(([, until]) => until > state.tick)
    .map(([id]) => id);
}

const days = (n: number) => n * TICKS_PER_DAY;

/** Aislados conocidos que aún no se han mandado a tipar, del microorganismo con más. */
function untypedIsolates(state: SimState): string[] {
  const typed = new Set<string>();
  for (const t of [...state.lab.typingResults, ...state.lab.typingPending])
    for (const id of t.isolateIds) typed.add(id);
  const byPathogen: Record<string, string[]> = {};
  for (const iso of Object.values(state.lab.isolates))
    if (!typed.has(iso.id)) (byPathogen[iso.pathogen] ??= []).push(iso.id);
  return Object.values(byPathogen)
    .reduce<string[]>((a, b) => (b.length > a.length ? b : a), [])
    .sort();
}

const anyContactPrecautions = (state: SimState): boolean =>
  Object.values(state.patients).some((p) => p.precautions.contact);

function addEffect(ctx: Ctx, e: Omit<TempEffect, 'source'>, source: EventId): void {
  ctx.state.dialogs.effects.push({ ...e, source });
}

/** Colonizaciones adquiridas reales en los últimos `d` días (verdad; para consecuencias "del mundo"). */
function realAcquiredLastDays(state: SimState, d: number): number {
  const h = state.truthHistory;
  const now = h.at(-1)?.cumAcquired ?? 0;
  const before = h.length > d ? h[h.length - 1 - d]!.cumAcquired : 0;
  return now - before;
}

/** Eventos que traen a la unidad al paciente portador del escenario (uno por escenario). */
export const TRANSFER_EVENTS: readonly EventId[] = ['kpcTransfer', 'mrsaTransfer', 'cdiffTransfer'];

/** Traslado de un portador: llega a las 48 h; rechazarlo no borra la cepa de la comarca. */
function transferSpec(id: EventId): EventSpec {
  return {
    options: ['acceptPrecautions', 'acceptStandard', 'refuse'],
    defaultOption: 'acceptStandard',
    resolve(ctx, option, dialog) {
      const d = ctx.state.dialogs;
      if (option === 'refuse') {
        adjustMeter(ctx.state, 'trust', -10, id, ctx.tick, ctx.events);
        adjustMeter(ctx.state, 'reputation', -3, id, ctx.tick, ctx.events);
        // Rechazarlo no borra la cepa de la comarca: puede llegar después, sin aviso ni precauciones.
        if (d.refusedReturnDay !== null)
          d.pendingTransfers.push({
            arrivalIndex: TRANSFER_INDEX_BASE + (d.count[id] ?? 1),
            precautions: false,
            sinceTick: ctx.tick,
            notBeforeTick: dialog.openedTick + days(d.refusedReturnDay),
            unannounced: true,
          });
        return;
      }
      d.pendingTransfers.push({
        arrivalIndex: TRANSFER_INDEX_BASE + (d.count[id] ?? 1),
        precautions: option === 'acceptPrecautions',
        sinceTick: ctx.tick,
        // El paciente llega a las 48 h de la llamada: decidir antes solo cambia cómo se le recibe.
        notBeforeTick: dialog.openedTick + DIALOG_TIMEOUT_TICKS,
      });
    },
  };
}

// ─── Casos clínicos de las vías (solo con `lines`) ───────────────────────────

/** Paciente (por orden de id) que cumple la condición: de dónde sale el caso del aviso. */
function firstPatient(state: SimState, pick: (p: SimState['patients'][string]) => boolean) {
  for (const id of Object.keys(state.patients).sort()) {
    const p = state.patients[id]!;
    if (p.lines && pick(p)) return p;
  }
  return null;
}

/** Vía roja y dura (grado 2 o más) que nadie ha visto todavía: la supervisora la ve en la ronda. */
const unseenPhlebitis = (p: SimState['patients'][string]) => {
  const ph = p.lines?.pvc?.phlebitis;
  return !!ph && !ph.seen && ph.grade >= 2;
};
/** Fiebre por una bacteriemia, con un catéter puesto y sin hemocultivos confirmados, en marcha ni recientes. */
const feverUnconfirmed = (state: SimState) => (p: SimState['patients'][string]) => {
  const L = state.lines;
  const l = p.lines;
  if (!L || !l?.bacteremia || l.bacteremia.resolved !== null || !l.bacteremia.febrile) return false;
  if (!l.pvc && !p.devices.cvc) return false;
  return (
    L.known[p.id]?.bloodstream !== 'confirmed' &&
    !L.cultures.some(
      (c) => c.patientId === p.id && (c.gramTick > state.tick || state.tick - c.takenTick < TICKS_PER_DAY),
    )
  );
};
/** S. aureus confirmado en sangre y sin endocarditis diagnosticada ni prueba en marcha. */
const confirmedWithoutEcho = (state: SimState) => (p: SimState['patients'][string]) => {
  const k = state.lines?.known[p.id];
  return (
    !!p.lines?.bacteremia &&
    p.lines.bacteremia.resolved === null &&
    k?.bloodstream === 'confirmed' &&
    !k.endocarditis &&
    !state.lines?.imaging.some((o) => o.patientId === p.id && o.resultTick > state.tick)
  );
};

const LINES_SPECS = {
  // La supervisora ve una vía enrojecida en la ronda.
  redLine: {
    options: ['removeAndSample', 'removeOnly', 'watch'],
    defaultOption: 'watch',
    costs: { removeAndSample: { euros: 0, hours: 0.75 }, removeOnly: { euros: 0, hours: 0.25 } },
    requires: (state) => !!state.lines && firstPatient(state, unseenPhlebitis) !== null,
    onOpen(ctx) {
      const p = firstPatient(ctx.state, unseenPhlebitis);
      return { patientId: p?.id ?? '', bed: p?.bedId ?? '' };
    },
    resolve(ctx, option, dialog) {
      const p = ctx.state.patients[String(dialog.data.patientId)];
      if (!p?.lines?.pvc) return;
      const k = knownLines(ctx.state, p.id);
      const ph = p.lines.pvc.phlebitis;
      // Verla es el primer paso: pasa a ser un signo conocido en la ficha, se retire o no la vía.
      if (ph && !ph.seen) {
        ph.seen = true;
        k.phlebitisSeenTick = ctx.tick;
      }
      if (option === 'watch') return;
      removeLineOf(p, 'pvc', ctx.tick);
      if (option === 'removeAndSample')
        takeCultures(ctx.state, ctx.scenario.lines!, ctx.streams!, p, ctx.tick, 'player');
    },
  },

  // El médico de guardia pregunta qué hacer con un paciente que tiene fiebre y una vía puesta.
  feverCase: {
    options: ['cultureAndTherapy', 'cultures', 'wait'],
    defaultOption: 'wait',
    costs: { cultureAndTherapy: { euros: 0, hours: 0.75 }, cultures: { euros: 0, hours: 0.25 } },
    requires: (state) => !!state.lines && firstPatient(state, feverUnconfirmed(state)) !== null,
    onOpen(ctx) {
      const p = firstPatient(ctx.state, feverUnconfirmed(ctx.state));
      return { patientId: p?.id ?? '', bed: p?.bedId ?? '' };
    },
    resolve(ctx, option, dialog) {
      const p = ctx.state.patients[String(dialog.data.patientId)];
      if (!p?.lines || option === 'wait' || !ctx.streams) return;
      takeCultures(ctx.state, ctx.scenario.lines!, ctx.streams, p, ctx.tick, 'player');
      if (option === 'cultureAndTherapy' && !p.lines.therapy)
        setTherapy(ctx.state, p, 'glycopeptide', ctx.tick);
    },
  },

  // Con S. aureus en sangre, el equipo médico se plantea si buscar endocarditis o dar el curso corto.
  echoRequest: {
    options: ['tee', 'tte', 'skip'],
    defaultOption: 'skip',
    costs: { tee: { euros: 0, hours: 1 }, tte: { euros: 0, hours: 0.5 } },
    requires: (state) => !!state.lines && firstPatient(state, confirmedWithoutEcho(state)) !== null,
    onOpen(ctx) {
      const p = firstPatient(ctx.state, confirmedWithoutEcho(ctx.state));
      return { patientId: p?.id ?? '', bed: p?.bedId ?? '' };
    },
    resolve(ctx, option, dialog) {
      const p = ctx.state.patients[String(dialog.data.patientId)];
      if (!p?.lines || option === 'skip' || !ctx.streams) return;
      placeImaging(
        ctx.state,
        ctx.scenario.lines!,
        ctx.streams,
        p,
        option === 'tee' ? 'tee' : 'tte',
        ctx.tick,
      );
    },
  },
} satisfies Partial<Record<EventId, EventSpec>>;

// ─── Personajes de la organización (bloque D) ───────────────────────────────

const ORGANIZATION_SPECS = {
  // La farmacéutica del PROA propone revisar cada mañana los antibióticos de amplio espectro.
  proaRound: {
    options: ['join', 'delegate', 'decline'],
    defaultOption: 'decline',
    costs: { join: { euros: 0, hours: 6 }, delegate: { euros: 0, hours: 1 } },
    resolve(ctx, option, dialog) {
      const until = dialog.openedTick + days(21);
      if (option === 'join') {
        // REF_TODO: valor orientativo, verificar (menos amplio espectro con auditoría prospectiva del PROA)
        addEffect(ctx, { kind: 'broadAbx', amount: -0.15, untilTick: until }, 'proaRound');
        adjustMeter(ctx.state, 'trust', 2, 'proaRound', ctx.tick, ctx.events);
      } else if (option === 'delegate') {
        addEffect(ctx, { kind: 'broadAbx', amount: -0.05, untilTick: until }, 'proaRound'); // REF_TODO: valor orientativo, verificar
      } else adjustMeter(ctx.state, 'trust', -2, 'proaRound', ctx.tick, ctx.events);
    },
  },

  // Microbiología ve aislados parecidos y ofrece tiparlos con su propio presupuesto.
  microbiologyCall: {
    options: ['typeNow', 'later'],
    defaultOption: 'later',
    costs: { typeNow: { euros: 0, hours: 1 } },
    requires: (state) => untypedIsolates(state).length >= 2,
    onOpen(ctx) {
      return { count: untypedIsolates(ctx.state).length };
    },
    resolve(ctx, option) {
      if (option !== 'typeNow' || !ctx.streams) return;
      const ids = untypedIsolates(ctx.state);
      if (ids.length > 0)
        requestTyping(ctx.state, ctx.scenario, ids, ctx.streams.stream('labActions'), ctx.tick);
    },
  },

  // Se estropea el analizador del laboratorio: todo lo que se envía tarda más. Es una sacudida a mitad de
  // partida que ataca a la información, justo cuando más hace falta. Se puede pagar un laboratorio externo
  // o pedir que prioricen los cultivos clínicos; si no, los resultados llegan con días de retraso.
  labOutage: {
    options: ['externalLab', 'triage', 'wait'],
    defaultOption: 'wait',
    costs: { externalLab: { euros: 1800, hours: 0 }, triage: { euros: 0, hours: 3 } },
    onOpen(ctx) {
      // diseño de juego: una semana de avería; los resultados se retrasan 2 días si no se hace nada.
      addEffect(ctx, { kind: 'labDelay', amount: 2, untilTick: ctx.tick + days(7) }, 'labOutage');
      return { days: 7, delay: 2, euros: 1800 };
    },
    resolve(ctx, option) {
      const eff = ctx.state.dialogs.effects.find((e) => e.source === 'labOutage' && e.kind === 'labDelay');
      if (!eff) return;
      if (option === 'externalLab') eff.amount = 0.5;
      else if (option === 'triage') eff.amount = 1;
    },
  },

  // La comisión de infecciones pide un informe de la situación de la unidad.
  infectionCommittee: {
    options: ['present', 'sendWritten', 'skip'],
    defaultOption: 'skip',
    costs: { present: { euros: 0, hours: 4 }, sendWritten: { euros: 0, hours: 1 } },
    resolve(ctx, option) {
      const { state, scenario, tick, events } = ctx;
      if (option === 'present') {
        // Con datos que muestran un problema, la comisión respalda las medidas (y la moral sube).
        const justified = communicationJustified(state, scenario, tick);
        adjustMeter(state, 'trust', justified ? 5 : 2, 'infectionCommittee', tick, events);
        if (justified) adjustMeter(state, 'morale', 2, 'infectionCommittee', tick, events);
      } else if (option === 'sendWritten') adjustMeter(state, 'trust', 1, 'infectionCommittee', tick, events);
      else adjustMeter(state, 'trust', -4, 'infectionCommittee', tick, events);
    },
  },

  // Un jefe de servicio escéptico cuestiona las precauciones de contacto.
  skepticalChief: {
    options: ['showData', 'escalate', 'giveIn'],
    defaultOption: 'giveIn',
    costs: { showData: { euros: 0, hours: 2 } },
    requires: anyContactPrecautions,
    resolve(ctx, option, dialog) {
      const { state, scenario, tick, events } = ctx;
      const until = dialog.openedTick + days(21);
      if (option === 'showData') {
        // Solo convencen los datos propios: sin casos conocidos, el servicio sigue a medio gas.
        if (communicationJustified(state, scenario, tick))
          adjustMeter(state, 'trust', 2, 'skepticalChief', tick, events);
        else
          addEffect(
            ctx,
            { kind: 'roleHygiene', role: 'doctor', amount: -0.05, untilTick: until },
            'skepticalChief',
          ); // REF_TODO: valor orientativo, verificar
      } else if (option === 'escalate') {
        adjustMeter(state, 'trust', -3, 'skepticalChief', tick, events);
        adjustMeter(state, 'morale', -2, 'skepticalChief', tick, events);
      } else {
        addEffect(
          ctx,
          { kind: 'roleHygiene', role: 'doctor', amount: -0.12, untilTick: until },
          'skepticalChief',
        ); // REF_TODO: valor orientativo, verificar
      }
    },
  },
} satisfies Partial<Record<EventId, EventSpec>>;

// ─── Reunión semanal y casos encadenados ────────────────────────────────────
// Costes y efectos: diseño de juego. La opción por defecto nunca hace nada (el contrafactual no cambia).

/** Pacientes con su primer positivo conocido entre `fromTick` (incluido) y `toTick`. */
function newPositives(state: SimState, fromTick: number, toTick: number): number {
  const first = new Map<string, number>();
  for (const r of state.lab.results)
    if (r.positive) first.set(r.patientId, Math.min(first.get(r.patientId) ?? Infinity, r.resultTick));
  return [...first.values()].filter((x) => x >= fromTick && x < toTick).length;
}

/** El equipo repasa lo que se sabe de la semana y elige en qué insistir hasta el lunes siguiente. */
const weeklyMeeting: EventSpec = {
  options: ['handHygiene', 'antibiotics', 'team', 'none'],
  defaultOption: 'none',
  costs: {
    handHygiene: { euros: 0, hours: 2 },
    antibiotics: { euros: 0, hours: 2 },
    team: { euros: 0, hours: 2 },
  },
  onOpen(ctx) {
    const { state, tick } = ctx;
    return {
      cases: newPositives(state, tick - days(7), tick + 1),
      before: newPositives(state, tick - days(14), tick - days(7)),
      hours: Math.floor(state.meters.pciHours),
    };
  },
  resolve(ctx, option, dialog) {
    if (option === 'none') return;
    // Insistir en lo mismo que la semana anterior rinde la mitad.
    const last = ctx.state.dialogs.resolved.findLast((d) => d.eventId === 'weeklyMeeting');
    const k = last?.option === option ? 0.5 : 1;
    const untilTick = dialog.openedTick + days(7);
    if (option === 'handHygiene')
      addEffect(ctx, { kind: 'hygiene', amount: 0.03 * k, untilTick }, 'weeklyMeeting');
    else if (option === 'antibiotics')
      addEffect(ctx, { kind: 'broadAbx', amount: -0.06 * k, untilTick }, 'weeklyMeeting');
    else adjustMeter(ctx.state, 'morale', 2 * k, 'weeklyMeeting', ctx.tick, ctx.events);
  },
};

/** Efecto todavía activo que dejó un aviso anterior. */
const lingering = (state: SimState, source: EventId) =>
  state.dialogs.effects.find(
    (e) => e.source === source && e.kind === 'roleHygiene' && e.untilTick > state.tick,
  );

const FOLLOW_UP_SPECS = {
  // Se le formó: ahora quiere tirar de los demás residentes.
  residentChampion: {
    options: ['support', 'thank'],
    defaultOption: 'thank',
    costs: { support: { euros: 0, hours: 2 } },
    resolve(ctx, option) {
      if (option !== 'support') return;
      addEffect(
        ctx,
        { kind: 'roleHygiene', role: 'doctor', amount: 0.06, untilTick: ctx.tick + days(21) },
        'residentChampion',
      );
      adjustMeter(ctx.state, 'morale', 1, 'residentChampion', ctx.tick, ctx.events);
    },
  },

  // Se dejó pasar: el mal hábito sigue y todavía se puede cortar.
  residentCopied: {
    options: ['session', 'talk', 'letBe'],
    defaultOption: 'letBe',
    costs: { session: { euros: 0, hours: 4 }, talk: { euros: 0, hours: 1 } },
    requires: (state) => !!lingering(state, 'newResident'),
    resolve(ctx, option) {
      const eff = lingering(ctx.state, 'newResident');
      if (!eff) return;
      if (option === 'session') eff.untilTick = ctx.tick + days(1);
      else if (option === 'talk') eff.amount /= 2;
    },
  },

  // Se avisó a su jefe: el residente cumple, pero ya no pregunta nada.
  residentHurt: {
    options: ['listen', 'moveOn'],
    defaultOption: 'moveOn',
    costs: { listen: { euros: 0, hours: 1 } },
    resolve(ctx, option) {
      if (option === 'listen') adjustMeter(ctx.state, 'morale', 3, 'residentHurt', ctx.tick, ctx.events);
    },
  },

  // La residencia se ha enterado del alta sin avisar: aún se puede ayudar antes de que lo cuente.
  residenceCall: {
    options: ['help', 'silence'],
    defaultOption: 'silence',
    costs: { help: { euros: 0, hours: 3 } },
    requires: (state) => state.dialogs.deferredReputation.some((x) => x.source === 'dischargePressure'),
    resolve(ctx, option) {
      if (option !== 'help') return;
      for (const x of ctx.state.dialogs.deferredReputation)
        if (x.source === 'dischargePressure') x.amount *= 0.25;
    },
  },

  // Los datos convencieron al jefe escéptico: ofrece presentarlos con el equipo.
  chiefAlly: {
    options: ['jointSession', 'thank'],
    defaultOption: 'thank',
    costs: { jointSession: { euros: 0, hours: 2 } },
    requires: (state) => !lingering(state, 'skepticalChief'),
    resolve(ctx, option) {
      if (option !== 'jointSession') return;
      addEffect(
        ctx,
        { kind: 'roleHygiene', role: 'doctor', amount: 0.06, untilTick: ctx.tick + days(21) },
        'chiefAlly',
      );
      adjustMeter(ctx.state, 'trust', 1, 'chiefAlly', ctx.tick, ctx.events);
    },
  },

  // Se cedió: sus médicos siguen sin bata y la supervisora pide reconducirlo.
  chiefSpreads: {
    options: ['roundTogether', 'memo', 'letBe'],
    defaultOption: 'letBe',
    costs: { roundTogether: { euros: 0, hours: 4 }, memo: { euros: 0, hours: 0.5 } },
    requires: (state) => !!lingering(state, 'skepticalChief'),
    resolve(ctx, option) {
      const eff = lingering(ctx.state, 'skepticalChief');
      if (!eff) return;
      if (option === 'roundTogether') eff.untilTick = ctx.tick + days(1);
      else if (option === 'memo') eff.amount *= 0.75;
    },
  },
} satisfies Partial<Record<EventId, EventSpec>>;

// ─── El edificio: aire, agua y lo que llega tosiendo ────────────────────────
// Costes y efectos: diseño de juego. Lo que hacen las opciones sobre el edificio (sellar, filtros, purga)
// es lo mismo que haría la acción equivalente en Acciones: aquí se ofrece en el momento en que importa.

const BUILDING_SPECS = {
  // Mantenimiento avisa de que empieza la obra de ampliación al otro lado de la fachada.
  buildingWorks: {
    options: ['seal', 'filters', 'nothing'],
    defaultOption: 'nothing',
    costs: { seal: { euros: 3200, hours: 4 }, filters: { euros: 5400, hours: 3 } },
    requires: (state) => !!state.building && !state.building.sealed,
    onOpen(ctx) {
      return { fromDay: ctx.scenario.air?.works.fromDay ?? 0, toDay: ctx.scenario.air?.works.toDay ?? 0 };
    },
    resolve(ctx, option) {
      const st = ctx.state.building;
      if (!st) return;
      if (option === 'seal') {
        st.sealed = true;
        adjustMeter(ctx.state, 'trust', 2, 'buildingWorks', ctx.tick, ctx.events);
        ctx.events.push({ type: 'worksSealed', tick: ctx.tick });
      } else if (option === 'filters') {
        st.hepa = true;
        ctx.events.push({ type: 'filtersUpgraded', tick: ctx.tick });
      }
    },
  },

  // Medicina preventiva propone muestrear el agua caliente de la planta.
  waterSample: {
    options: ['sample', 'flush', 'skip'],
    defaultOption: 'skip',
    costs: { sample: { euros: 420, hours: 2 }, flush: { euros: 900, hours: 2 } },
    requires: (state) => !!state.building,
    resolve(ctx, option) {
      const st = ctx.state.building;
      const water = ctx.scenario.water;
      if (!st || !water) return;
      if (option === 'sample') {
        // Muestrear no cambia el agua: cambia lo que se sabe de ella.
        st.measured = { tick: ctx.tick, level: st.legionella };
      } else if (option === 'flush') {
        st.legionella = Math.max(0, st.legionella * water.flushEffect);
        st.lastFlushTick = ctx.tick;
        st.flushes += 1;
        st.measured = null;
        ctx.events.push({ type: 'waterFlushed', tick: ctx.tick });
      }
    },
  },

  // Un paciente ingresado desde hace días resulta tener una tuberculosis pulmonar bacilífera: hasta que
  // esté en una habitación con presión negativa, cada entrada es una exposición del personal.
  airborneCase: {
    options: ['negativeRoom', 'maskAndSingle', 'wait'],
    defaultOption: 'wait',
    costs: { negativeRoom: { euros: 650, hours: 3 }, maskAndSingle: { euros: 120, hours: 1 } },
    onOpen(ctx) {
      const first = Object.values(ctx.state.patients).sort((a, b) => a.arrivalIndex - b.arrivalIndex)[0];
      return { bed: first?.bedId ?? '', patientId: first?.id ?? '' };
    },
    resolve(ctx, option, dialog) {
      const p = ctx.state.patients[String(dialog.data.patientId)];
      if (option === 'negativeRoom') {
        // Se va al box de presión negativa de la UCI: la planta se queda tranquila y el equipo lo nota.
        if (p) p.precautions = { contact: true, isolation: true };
        adjustMeter(ctx.state, 'trust', 3, 'airborneCase', ctx.tick, ctx.events);
        adjustMeter(ctx.state, 'morale', 1, 'airborneCase', ctx.tick, ctx.events);
      } else if (option === 'maskAndSingle') {
        // Mejor que nada, pero una habitación normal no saca el aire fuera.
        if (p) p.precautions = { contact: true, isolation: true };
        adjustMeter(ctx.state, 'trust', 1, 'airborneCase', ctx.tick, ctx.events);
        adjustMeter(ctx.state, 'morale', -1, 'airborneCase', ctx.tick, ctx.events);
      } else {
        adjustMeter(ctx.state, 'trust', -4, 'airborneCase', ctx.tick, ctx.events);
        adjustMeter(ctx.state, 'morale', -4, 'airborneCase', ctx.tick, ctx.events);
      }
    },
  },
} satisfies Partial<Record<EventId, EventSpec>>;

export const EVENT_SPECS: Record<EventId, EventSpec> = {
  ...BUILDING_SPECS,
  ...ORGANIZATION_SPECS,
  ...FOLLOW_UP_SPECS,
  weeklyMeeting,
  ...LINES_SPECS,
  kpcTransfer: transferSpec('kpcTransfer'),
  mrsaTransfer: transferSpec('mrsaTransfer'),
  cdiffTransfer: transferSpec('cdiffTransfer'),

  // Presión para tratar con antibióticos de amplio espectro durante dos semanas (más C. difficile).
  abxPressure: {
    options: ['accept', 'negotiate', 'refuse'],
    defaultOption: 'accept',
    costs: { negotiate: { euros: 0, hours: 4 } },
    resolve(ctx, option, dialog) {
      const until = dialog.openedTick + days(14);
      if (option === 'accept') {
        addEffect(ctx, { kind: 'broadAbx', amount: 0.3, untilTick: until }, 'abxPressure');
      } else if (option === 'negotiate') {
        addEffect(ctx, { kind: 'broadAbx', amount: 0.1, untilTick: until }, 'abxPressure');
        adjustMeter(ctx.state, 'trust', -2, 'abxPressure', ctx.tick, ctx.events);
      } else {
        adjustMeter(ctx.state, 'trust', -5, 'abxPressure', ctx.tick, ctx.events);
      }
    },
  },

  // Auditoría externa de higiene de manos: el resultado depende del cumplimiento real del momento.
  externalAudit: {
    options: ['prepare', 'asUsual'],
    defaultOption: 'asUsual',
    costs: { prepare: { euros: 0, hours: 8 } },
    resolve(ctx, option, dialog) {
      let measured = 0;
      for (const role of ['nurse', 'aux', 'doctor'] as const)
        for (const m of ['before', 'after'] as const)
          measured += handHygieneCompliance(ctx.state, ctx.scenario, role, m) / 6;
      if (option === 'prepare') {
        measured += 0.05;
        addEffect(ctx, { kind: 'hygiene', amount: 0.05, untilTick: ctx.tick + days(7) }, 'externalAudit');
      }
      dialog.data.measured = Math.round(measured * 100);
      const [trust, rep] = measured >= 0.6 ? [6, 3] : measured >= 0.45 ? [0, 0] : [-6, -2];
      adjustMeter(ctx.state, 'trust', trust, 'externalAudit', ctx.tick, ctx.events);
      adjustMeter(ctx.state, 'reputation', rep, 'externalAudit', ctx.tick, ctx.events);
    },
  },

  // Corte de prevalencia regional: participar da un cribado puntual gratis.
  prevalenceSurvey: {
    options: ['participate', 'decline'],
    defaultOption: 'decline',
    costs: { participate: { euros: 0, hours: 6 } },
    resolve(ctx, option) {
      if (option === 'participate') {
        for (const id of Object.keys(ctx.state.patients).sort())
          orderScreening(ctx.state, ctx.scenario, ctx.state.patients[id]!, 'survey', ctx.tick);
        adjustMeter(ctx.state, 'reputation', 2, 'prevalenceSurvey', ctx.tick, ctx.events);
      } else {
        adjustMeter(ctx.state, 'trust', -2, 'prevalenceSurvey', ctx.tick, ctx.events);
      }
    },
  },

  // Ola de gripe: más ingresos y más carga.
  fluWave: {
    options: ['absorb', 'divertElective'],
    defaultOption: 'absorb',
    resolve(ctx, option, dialog) {
      // Los efectos cuentan desde que empieza el evento, no desde que se decide.
      const until = dialog.openedTick + days(14);
      if (option === 'absorb') {
        addEffect(ctx, { kind: 'extraArrivals', amount: 1.2, untilTick: until }, 'fluWave');
        addEffect(ctx, { kind: 'morale', amount: -0.5, untilTick: until }, 'fluWave');
      } else {
        addEffect(ctx, { kind: 'extraArrivals', amount: 0.4, untilTick: until }, 'fluWave');
        adjustMeter(ctx.state, 'trust', -6, 'fluWave', ctx.tick, ctx.events);
      }
    },
  },

  // El gel hidroalcohólico se acaba dentro de una semana: o compra urgente, o se espera al pedido.
  rubStockout: {
    options: ['emergencyPurchase', 'soapAndWater'],
    defaultOption: 'soapAndWater',
    costs: { emergencyPurchase: { euros: 2000, hours: 0 } },
    onOpen(ctx) {
      // diseño de juego: aviso con una semana y cinco días sin gel hasta que llega el pedido.
      const fromTick = ctx.tick + days(7);
      addEffect(ctx, { kind: 'stockout', amount: 1, fromTick, untilTick: fromTick + days(5) }, 'rubStockout');
      return { warn: 7, days: 5, euros: 2000 };
    },
    resolve(ctx, option) {
      if (option === 'emergencyPurchase') {
        for (const e of ctx.state.dialogs.effects)
          if (e.source === 'rubStockout' && e.kind === 'stockout') {
            // La compra urgente llega en medio día: si aún quedaba gel, no llega a faltar.
            e.untilTick = Math.min(e.untilTick, ctx.tick + 12);
            e.fromTick = Math.min(e.fromTick ?? ctx.tick, e.untilTick);
          }
      }
    },
  },

  // Residente nuevo que se salta la higiene de manos (baja el cumplimiento de medicina).
  newResident: {
    options: ['training', 'ignore', 'reportToChief'],
    defaultOption: 'ignore',
    costs: { training: { euros: 0, hours: 3 } },
    onOpen(ctx) {
      addEffect(
        ctx,
        { kind: 'roleHygiene', role: 'doctor', amount: -0.2, untilTick: ctx.tick + days(21) },
        'newResident',
      );
      return { days: 21 };
    },
    resolve(ctx, option) {
      const eff = ctx.state.dialogs.effects.find(
        (e) => e.source === 'newResident' && e.kind === 'roleHygiene',
      );
      if (!eff) return;
      if (option === 'training') eff.untilTick = ctx.tick + days(1);
      else if (option === 'reportToChief') {
        eff.amount = -0.08;
        adjustMeter(ctx.state, 'morale', -3, 'newResident', ctx.tick, ctx.events);
      }
    },
  },

  // Cirugía presiona para no cancelar quirófanos: quiere camas de UCI para posoperatorios.
  surgicalPressure: {
    options: ['accept', 'refuse', 'negotiate'],
    defaultOption: 'accept',
    costs: { negotiate: { euros: 0, hours: 3 } },
    resolve(ctx, option, dialog) {
      const until = dialog.openedTick + days(5);
      if (option === 'accept') {
        ctx.state.admissionsOpen = true;
        addEffect(ctx, { kind: 'extraArrivals', amount: 1, untilTick: until }, 'surgicalPressure');
      } else if (option === 'negotiate') {
        adjustMeter(ctx.state, 'trust', -3, 'surgicalPressure', ctx.tick, ctx.events);
        addEffect(ctx, { kind: 'extraArrivals', amount: 0.5, untilTick: until }, 'surgicalPressure');
      } else {
        adjustMeter(ctx.state, 'trust', -8, 'surgicalPressure', ctx.tick, ctx.events);
      }
    },
  },

  // Urgencias colapsada: Dirección pide más ingresos aunque la unidad se quede sin camas para aislar.
  erBedRequest: {
    options: ['acceptAll', 'negotiate', 'keepIsolationBeds'],
    defaultOption: 'acceptAll',
    costs: { negotiate: { euros: 0, hours: 2 } },
    resolve(ctx, option, dialog) {
      const until = dialog.openedTick + days(4);
      if (option === 'acceptAll') {
        ctx.state.admissionsOpen = true;
        adjustMeter(ctx.state, 'trust', 3, 'erBedRequest', ctx.tick, ctx.events);
        addEffect(ctx, { kind: 'extraArrivals', amount: 1.5, untilTick: until }, 'erBedRequest');
      } else if (option === 'negotiate') {
        adjustMeter(ctx.state, 'trust', -1, 'erBedRequest', ctx.tick, ctx.events);
        addEffect(ctx, { kind: 'extraArrivals', amount: 0.75, untilTick: until }, 'erBedRequest');
      } else {
        adjustMeter(ctx.state, 'trust', -6, 'erBedRequest', ctx.tick, ctx.events);
        adjustMeter(ctx.state, 'reputation', -1, 'erBedRequest', ctx.tick, ctx.events);
      }
    },
  },

  // La familia de un portador ve el cartel de aislamiento y pregunta si es contagioso y si puede visitarle.
  familyInfo: {
    options: ['explain', 'minimal', 'restrictVisits'],
    defaultOption: 'minimal',
    costs: { explain: { euros: 0, hours: 1 } },
    requires: (state) => knownCarrierBed(state) !== null,
    onOpen(ctx) {
      return { bed: knownCarrierBed(ctx.state)?.bedId ?? '' };
    },
    resolve(ctx, option) {
      const { state, tick, events } = ctx;
      if (option === 'explain') {
        adjustMeter(state, 'reputation', 3, 'familyInfo', tick, events);
        adjustMeter(state, 'morale', 1, 'familyInfo', tick, events);
      } else if (option === 'minimal') adjustMeter(state, 'reputation', -2, 'familyInfo', tick, events);
      else {
        // Prohibir las visitas no está indicado con precauciones de contacto: la familia lo vive como un castigo.
        adjustMeter(state, 'reputation', -5, 'familyInfo', tick, events);
        adjustMeter(state, 'morale', -1, 'familyInfo', tick, events);
      }
    },
  },

  // Gerencia quiere liberar camas: un portador conocido puede irse ya a una residencia.
  dischargePressure: {
    options: ['dischargeInformed', 'keepUntilNegative', 'dischargeSilent'],
    defaultOption: 'dischargeSilent',
    costs: { dischargeInformed: { euros: 0, hours: 1 } },
    requires: (state) => knownCarrierBed(state) !== null,
    onOpen(ctx) {
      const c = knownCarrierBed(ctx.state);
      return { bed: c?.bedId ?? '', patient: c?.patientId ?? '' };
    },
    resolve(ctx, option, dialog) {
      const { state, tick, events } = ctx;
      const p = state.patients[String(dialog.data.patient)];
      if (option === 'keepUntilNegative') {
        adjustMeter(state, 'trust', -5, 'dischargePressure', tick, events);
        return;
      }
      if (p && p.outcome !== 'death') p.plannedLeaveTick = Math.min(p.plannedLeaveTick, tick + 1);
      if (option === 'dischargeInformed') {
        adjustMeter(state, 'trust', 2, 'dischargePressure', tick, events);
        adjustMeter(state, 'reputation', 1, 'dischargePressure', tick, events);
      } else {
        adjustMeter(state, 'trust', 3, 'dischargePressure', tick, events);
        // La residencia se entera por su cuenta (o no): un sorteo fijo por aviso.
        if (ctx.streams?.derive(`silent:${dialog.id}`).bernoulli(0.5) ?? true)
          // REF_TODO: valor orientativo, verificar
          state.dialogs.deferredReputation.push({
            tick: tick + days(14),
            amount: -8,
            source: 'dischargePressure',
          });
      }
    },
  },

  // Bajas en el equipo: el turno va corto y la supervisora pregunta cómo cubrirlo.
  staffShortage: {
    options: ['agency', 'doubleShift', 'accept'],
    defaultOption: 'accept',
    costs: { agency: { euros: 900, hours: 0 } },
    requires: (state) => absentNow(state).length > 0,
    onOpen(ctx) {
      return { count: absentNow(ctx.state).length };
    },
    resolve(ctx, option) {
      const { state, tick, events } = ctx;
      const absent = absentNow(state);
      if (option === 'accept' || absent.length === 0) return;
      // Se cubren las bajas: entra alguien de refuerzo (agencia) o se doblan turnos.
      for (const id of absent) delete state.absentStaff[id];
      if (option === 'doubleShift') {
        adjustMeter(state, 'morale', -4, 'staffShortage', tick, events);
        for (const s of state.staff) if (s.onDuty) s.fatigue = Math.min(100, s.fatigue + 25);
      }
    },
  },

  // Un periodista pregunta (lo dispara una filtración). Haber avisado a Salud Pública amortigua el golpe.
  journalist: {
    options: ['transparent', 'noComment', 'deny'],
    defaultOption: 'noComment',
    resolve(ctx, option) {
      const { state, tick, events } = ctx;
      const ph = state.levers.communications.publicHealth;
      const shielded = ph !== null && tick - ph < days(42);
      const k = shielded ? 0.3 : 1;
      if (option === 'transparent') {
        adjustMeter(state, 'reputation', -6 * k, 'journalist', tick, events);
        adjustMeter(state, 'trust', -3, 'journalist', tick, events);
      } else if (option === 'noComment') {
        adjustMeter(state, 'reputation', -10 * k, 'journalist', tick, events);
      } else {
        adjustMeter(state, 'trust', 2, 'journalist', tick, events);
        // Negar un brote real sale caro cuando se publica (una semana después).
        if (realAcquiredLastDays(state, 28) >= 3)
          state.dialogs.deferredReputation.push({
            tick: tick + days(7),
            amount: -30 * (shielded ? 0.5 : 1),
            source: 'journalist',
          });
      }
    },
  },
};

// ─── Motor ───────────────────────────────────────────────────────────────────

export function initDialogs(state: SimState, scenario: ScenarioDef, streams: RngStreams): void {
  for (const ev of scenario.events) {
    if (ev.trigger.kind !== 'scripted') continue;
    const r = streams.derive(`evday:${ev.id}`);
    const { fromDay, toDay } = ev.trigger;
    state.dialogs.scriptedDay[ev.id] = fromDay + r.int(toDay - fromDay + 1);
  }
  const tp = scenario.transferPatient;
  const back = streams.derive('refusedReturn');
  const returns = back.bernoulli(tp.refusedReturnProb);
  const { min, max } = tp.refusedReturnDays;
  const day = min + back.int(max - min + 1);
  state.dialogs.refusedReturnDay = returns ? day : null;
}

export function openDialog(ctx: Ctx, id: EventId, follows?: Dialog['follows']): Dialog {
  const spec = EVENT_SPECS[id];
  const d = ctx.state.dialogs;
  d.count[id] = (d.count[id] ?? 0) + 1;
  const dialog: Dialog = {
    // Numeración propia: hay sorteos que dependen del número del aviso y estos no deben moverlos.
    id:
      id === 'weeklyMeeting' || id in FOLLOW_UP_SPECS
        ? `${id}-${d.count[id]}`
        : `EV${String(d.nextId++).padStart(3, '0')}`,
    eventId: id,
    openedTick: ctx.tick,
    expiresTick: ctx.tick + DIALOG_TIMEOUT_TICKS,
    options: [...spec.options],
    defaultOption: spec.defaultOption,
    data: {},
  };
  dialog.data = spec.onOpen?.(ctx) ?? {};
  if (follows) dialog.follows = follows;
  d.open.push(dialog);
  ctx.events.push({ type: 'dialogOpened', tick: ctx.tick, dialog: structuredClone(dialog) });
  return dialog;
}

function resolve(ctx: Ctx, dialog: Dialog, option: string, auto: boolean): void {
  const d = ctx.state.dialogs;
  d.open = d.open.filter((x) => x.id !== dialog.id);
  const cost = EVENT_SPECS[dialog.eventId].costs?.[option];
  if (cost) charge(ctx.state, ctx.scenario, cost, dialog.eventId);
  EVENT_SPECS[dialog.eventId].resolve(ctx, option, dialog);
  d.resolved.push({ ...dialog, option, resolvedTick: ctx.tick, auto });
  ctx.events.push({
    type: 'dialogResolved',
    tick: ctx.tick,
    dialogId: dialog.id,
    eventId: dialog.eventId,
    option,
    auto,
  });
}

/** Coste de una opción (null = gratis): la interfaz lo muestra y la desactiva si no alcanza. */
export function dialogOptionCost(id: EventId, option: string): Cost | null {
  return EVENT_SPECS[id].costs?.[option] ?? null;
}

export function resolveDialogAction(ctx: Ctx, dialogId: string, option: string): string | null {
  const dialog = ctx.state.dialogs.open.find((x) => x.id === dialogId);
  if (!dialog) return 'unknownDialog';
  if (!dialog.options.includes(option)) return 'invalidOption';
  const cost = dialogOptionCost(dialog.eventId, option);
  const why = cost && canAfford(ctx.state, cost);
  if (why) return why;
  resolve(ctx, dialog, option, false);
  return null;
}

/** Avisos del almacén: la hora en que falta el gel y la hora en que llega el pedido. */
export function supplyNotices(ctx: Ctx): void {
  for (const e of ctx.state.dialogs.effects) {
    if (e.kind !== 'stockout') continue;
    if (e.fromTick === ctx.tick && e.untilTick > ctx.tick)
      ctx.events.push({ type: 'supply', tick: ctx.tick, state: 'runout' });
    if (e.untilTick === ctx.tick) ctx.events.push({ type: 'supply', tick: ctx.tick, state: 'arrived' });
  }
}

/** Diálogos caducados: se aplica la opción por defecto. */
export function expireDialogs(ctx: Ctx): void {
  for (const dialog of [...ctx.state.dialogs.open])
    if (dialog.expiresTick <= ctx.tick) resolve(ctx, dialog, dialog.defaultOption, true);
}

function isOpen(state: SimState, id: EventId): boolean {
  return state.dialogs.open.some((d) => d.eventId === id);
}

/** Comprobaciones diarias: eventos guionizados y aleatorios (9:00) y filtraciones (12:00). */
export function checkTriggers(ctx: Ctx, streams: RngStreams): void {
  const { state, scenario, tick } = ctx;
  const hour = hourOf(tick);
  const day = dayOf(tick);
  for (const ev of scenario.events) {
    const t = ev.trigger;
    if (day < t.fromDay || day > t.toDay || isOpen(state, ev.id)) continue;
    const count = state.dialogs.count[ev.id] ?? 0;
    if (t.kind === 'scripted') {
      if (hour === EVENT_CHECK_HOUR && count === 0 && state.dialogs.scriptedDay[ev.id] === day)
        openDialog(ctx, ev.id);
    } else if (t.kind === 'random') {
      if (hour !== EVENT_CHECK_HOUR || count >= t.maxTimes) continue;
      if (!streams.derive(`ev:${ev.id}:${day}`).bernoulli(t.perDay)) continue;
      const requires = EVENT_SPECS[ev.id].requires;
      if (!requires || requires(state)) openDialog(ctx, ev.id);
    } else if (t.kind === 'weekly') {
      if (hour === EVENT_CHECK_HOUR && day % DAYS_PER_WEEK === 0) openDialog(ctx, ev.id);
    } else if (t.kind === 'followUp') {
      if (hour !== EVENT_CHECK_HOUR || count > 0) continue;
      const from = state.dialogs.resolved.find((d) => d.eventId === t.after && d.option === t.option);
      if (!from || tick - from.resolvedTick < days(t.afterDays)) continue;
      const requires = EVENT_SPECS[ev.id].requires;
      if (!requires || requires(state))
        openDialog(ctx, ev.id, { eventId: t.after, option: t.option, tick: from.resolvedTick });
    } else if (ev.id === 'journalist') {
      if (hour !== LEAK_CHECK_HOUR || count >= t.maxTimes) continue;
      if (streams.derive(`leak:${day}`).bernoulli(leakProbability(state, scenario))) openDialog(ctx, ev.id);
    }
  }
}

/** Probabilidad diaria de filtración: crece con infecciones y muertes atribuibles reales recientes. */
export function leakProbability(state: SimState, scenario: ScenarioDef): number {
  const lk = scenario.meters.leak;
  const h = state.truthHistory;
  const last = h.at(-1);
  if (!last) return 0;
  const prev = h.length > lk.windowDays ? h[h.length - 1 - lk.windowDays]! : undefined;
  const inf = last.cumInfections - (prev?.cumInfections ?? 0);
  const deaths = last.cumAttributableDeaths - (prev?.cumAttributableDeaths ?? 0);
  // Dirección cierra ingresos y la gente habla: cada cierre anterior pesa mientras sigan cerrados.
  const closed = state.admissionsOpen
    ? 0
    : scenario.meters.memory.leakPerClosure * state.levers.memory.closures;
  return Math.min(0.5, lk.perRecentInfection * inf + lk.perRecentDeath * deaths + closed);
}

/** Aumento de la probabilidad de amplio espectro en los ingresos por efectos activos (presión antibiótica). */
export function broadAbxBoost(state: SimState, tick: number): number {
  return state.dialogs.effects
    .filter((e) => e.kind === 'broadAbx' && e.untilTick > tick)
    .reduce((s, e) => s + e.amount, 0);
}

/** Llegadas extra por efectos activos (gripe, posoperatorios), en su propio flujo. */
export function extraArrivalsThisHour(state: SimState, tick: number, streams: RngStreams): number {
  const rate = state.dialogs.effects
    .filter((e) => e.kind === 'extraArrivals' && e.untilTick > tick)
    .reduce((s, e) => s + e.amount, 0);
  return rate > 0 ? streams.stream('extraArrivals').poisson(rate / TICKS_PER_DAY) : 0;
}

/** Hay cama para el traslado (los traslados aceptados entran aunque los ingresos estén cerrados). */
export function transferBed(state: SimState): string | null {
  const free = state.beds.filter((b) => b.open && b.patientId === null && b.hold === null);
  const single = free.find((b) => b.roomKind === 'single');
  return single?.id ?? admissionBeds(state)[0] ?? free.find((b) => !isCohortBed(state, b))?.id ?? null;
}

export function applyDeferred(ctx: Ctx): void {
  const d = ctx.state.dialogs;
  if (!d.deferredReputation.some((x) => x.tick <= ctx.tick)) return;
  d.deferredReputation = d.deferredReputation.filter((x) => {
    if (x.tick > ctx.tick) return true;
    adjustMeter(ctx.state, 'reputation', x.amount, x.source, ctx.tick, ctx.events);
    return false;
  });
}
