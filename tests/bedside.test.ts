import { describe, expect, it } from 'vitest';
import { createSim, playStrategy, replay, RngStreams, TICKS_PER_DAY, type Sim } from '../src/engine';
import {
  cleanersLevel,
  CLEANING_POINTS,
  pointChances,
  terminalCleaning,
  terminalThoroughness,
} from '../src/engine/bedside';
import { coachBoost } from '../src/engine/coaching';
import type { Action, Patient, SimState } from '../src/engine/types';
import { medicinaSarm, uciKpc } from '../src/scenarios';

// Sin eventos con diálogo: aquí solo importa lo que se comprueba a pie de cama.
const uci = { ...uciKpc, events: [] };
const medicina = { ...medicinaSarm, events: [] };
const kpc = uci.pathogens[0]!.id;
const def = uci.bedside;

/** Envía una acción, avanza una hora y devuelve el motivo del rechazo (o null). */
function act(sim: Sim, action: Action): string | null {
  sim.dispatch(action);
  sim.step();
  return sim.state.actionLog.at(-1)!.rejected ?? null;
}

/** Da de alta ahora a quien ocupa una cama: su limpieza terminal es la de esta hora. */
function discharge(sim: Sim): string {
  const p = Object.values(sim.state.patients).find((x) => x.outcome !== 'death')!;
  (p as Patient).plannedLeaveTick = sim.state.tick;
  sim.step();
  return p.bedId;
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

describe('linterna UV: la limpieza terminal se puede comprobar', () => {
  it('reparte la media entre los puntos sin perder el patrón', () => {
    for (const target of [0.3, 0.495, 0.6, 0.82, 1]) {
      const c = pointChances(def, target);
      expect(mean(CLEANING_POINTS.map((p) => c[p]))).toBeCloseTo(target, 6);
      expect(CLEANING_POINTS.every((p) => c[p] >= 0 && c[p] <= 1)).toBe(true);
      if (target < 1) expect(c.tap).toBeGreaterThan(c.switch);
    }
  });

  it('sin comprobar se limpia lo que dice la planta, y lo que mejora es lo que se olvidaba', () => {
    const sim = createSim(uci, 5);
    const st = sim.state as SimState;
    const streams = new RngStreams(5, {});
    const missedAt = (level: number) =>
      Array.from({ length: 400 }, (_, i) => {
        st.bedside.cleaners = { level, tick: i };
        terminalCleaning(st, uci, 'B01', streams, i, []);
        return st.bedside.terminal.B01!.missed;
      });
    const before = missedAt(0);
    const after = missedAt(1);
    const share = (xs: readonly (readonly string[])[]) => 1 - mean(xs.map((m) => m.length)) / 10;
    expect(share(before)).toBeCloseTo(uci.staffing.terminalCleaning.baseline, 1);
    expect(share(after)).toBeCloseTo(uci.staffing.terminalCleaning.withFeedback, 1);
    // Mismos sorteos: con más atención, nunca se olvida un punto que antes se limpiaba.
    after.forEach((m, i) => expect(before[i]).toEqual(expect.arrayContaining(m)));
  });

  it('solo se puede mirar una cama recién limpiada, una vez y mientras duran las marcas', () => {
    const sim = createSim(uci, 5);
    sim.run(12);
    const never = sim.getView().beds.find((b) => b.terminal === null)!;
    expect(act(sim, { type: 'checkCleaning', bedId: never.id })).toBe('nothingToCheck');
    expect(act(sim, { type: 'checkCleaning', bedId: 'X99' })).toBe('unknownBed');

    const bed = discharge(sim);
    expect(sim.getView().beds.find((b) => b.id === bed)!.terminal).toMatchObject({
      checkable: true,
      missed: null,
    });
    const { budget, pciHours } = sim.state.meters;
    expect(act(sim, { type: 'checkCleaning', bedId: bed })).toBeNull();
    expect(budget - sim.state.meters.budget).toBeGreaterThanOrEqual(def.costs.checkCleaning.euros);
    expect(pciHours - sim.state.meters.pciHours).toBeCloseTo(def.costs.checkCleaning.hours, 6);
    const seen = sim.getView();
    const check = seen.bedside.checks[0]!;
    expect(check).toMatchObject({ bedId: bed, of: 10 });
    expect(seen.beds.find((b) => b.id === bed)!.terminal!.missed).toEqual(check.missed);
    expect(seen.events.some((e) => e.type === 'cleaningChecked')).toBe(true);
    expect(act(sim, { type: 'checkCleaning', bedId: bed })).toBe('nothingToCheck');
  });

  it('las marcas duran un día', () => {
    const sim = createSim(uci, 9);
    const st = sim.state as SimState;
    sim.run(48);
    const mark = (hours: number) => {
      st.bedside.terminal.B02 = { tick: st.tick - hours, missed: ['switch'], checkedTick: null };
      return sim.getView().beds.find((b) => b.id === 'B02')!.terminal!.checkable;
    };
    expect(mark(def.cleaning.checkWindowHours)).toBe(true);
    expect(mark(def.cleaning.checkWindowHours + 1)).toBe(false);
    expect(act(sim, { type: 'checkCleaning', bedId: 'B02' })).toBe('nothingToCheck');
  });

  it('al comprobar se repasa lo que brillaba: queda como una limpieza completa', () => {
    const sim = createSim(uci, 21);
    const st = sim.state as SimState;
    const e = uci.pathogens[0]!.cleaningEfficacy;
    const bed = st.beds.find((b) => !b.patientId)!.id;
    const surface = st.environment.surfaces[bed]![kpc]!;
    const missed = CLEANING_POINTS.slice(0, 6);
    const share = 0.4;
    // Lo que dejó una limpieza que llegó a cuatro puntos de diez…
    surface.level = 1 - (share * e.terminal + (1 - share) * e.routine);
    surface.strainId = 'x';
    st.bedside.terminal[bed] = { tick: 0, missed: [...missed], checkedTick: null };
    // (sin nadie en la cama no hay más excreción en esa hora)
    expect(act(sim, { type: 'checkCleaning', bedId: bed })).toBeNull();
    expect(surface.level).toBeGreaterThan(0.9 * (1 - e.terminal));
    expect(surface.level).toBeLessThanOrEqual(1 - e.terminal);
  });

  it('enseñar los resultados mejora al equipo de limpieza, y se pierde si nadie vuelve', () => {
    const sim = createSim(uci, 5);
    const st = sim.state as SimState;
    const at = (tick: number) => terminalThoroughness(st, uci, tick);
    expect(at(0)).toBeCloseTo(0.495, 6);
    for (let k = 0; k < 8; k++) {
      st.bedside.terminal.B01 = { tick: st.tick, missed: ['door'], checkedTick: null };
      expect(act(sim, { type: 'checkCleaning', bedId: 'B01' })).toBeNull();
    }
    const now = st.tick;
    expect(at(now)).toBeGreaterThan(0.79);
    expect(at(now)).toBeLessThanOrEqual(uci.staffing.terminalCleaning.withFeedback);
    const later = now + def.cleaning.halfLifeDays * TICKS_PER_DAY;
    expect(cleanersLevel(st, uci, later)).toBeCloseTo(cleanersLevel(st, uci, now) / 2, 2);
  });

  it('una limpieza supervisada llega a todo y no hace falta comprobarla', () => {
    const sim = createSim(uci, 5);
    expect(act(sim, { type: 'terminalClean', bedId: 'B03' })).toBeNull();
    expect(sim.getView().beds.find((b) => b.id === 'B03')!.terminal).toMatchObject({
      checkable: false,
      missed: [],
    });
    expect(act(sim, { type: 'checkCleaning', bedId: 'B03' })).toBe('nothingToCheck');
  });
});

describe('acompañar a una persona del turno', () => {
  const nurse = (sim: Sim) =>
    sim.state.staff
      .filter((s) => s.onDuty && s.role === 'nurse')
      .sort((a, b) => b.assignedBeds.length - a.assignedBeds.length)[0]!;

  it('ve sus contactos, se lo comenta y mejora un tiempo', () => {
    const sim = createSim(uci, 8);
    sim.run(9);
    const n = nurse(sim);
    expect(coachBoost(n, uci, sim.state.tick)).toBe(0);
    expect(act(sim, { type: 'coachStaff', staffId: n.id })).toBeNull();
    for (let i = 0; i < 3 && sim.state.bedside.watch; i++) sim.step();
    const s = sim.getView().bedside.sessions[0]!;
    expect(s).toMatchObject({ staffId: n.id, name: n.name, role: 'nurse' });
    expect(s.contacts.length).toBeGreaterThan(0);
    const now = sim.state.tick;
    expect(coachBoost(n, uci, now)).toBeCloseTo(def.coaching.boost * def.coaching.gainPerSession, 2);
    expect(coachBoost(n, uci, now + 28 * TICKS_PER_DAY)).toBeCloseTo(coachBoost(n, uci, now) / 2, 3);
    // No cuenta como auditoría: esa estadística es de otra herramienta.
    expect(sim.state.hygieneWeeks.every((w) => w.observed.opportunities === 0)).toBe(true);
  });

  it('solo a quien está de turno y atiende pacientes, y de uno en uno', () => {
    const sim = createSim(uci, 8);
    sim.run(9);
    const off = sim.state.staff.find((s) => !s.onDuty)!;
    const cleaner = sim.state.staff.find((s) => s.onDuty && s.role === 'cleaner');
    expect(act(sim, { type: 'coachStaff', staffId: off.id })).toBe('notOnDuty');
    if (cleaner) expect(act(sim, { type: 'coachStaff', staffId: cleaner.id })).toBe('notClinical');
    const [a, b] = sim.state.staff.filter((s) => s.onDuty && s.role === 'nurse');
    sim.dispatch({ type: 'coachStaff', staffId: a!.id });
    sim.dispatch({ type: 'coachStaff', staffId: b!.id });
    sim.step();
    expect(sim.state.actionLog.at(-1)!.rejected).toBe('alreadyWatching');
  });

  it('con alguien delante se cumple más (efecto Hawthorne)', () => {
    const seen: boolean[] = [];
    let real = 0;
    let of = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const sim = createSim(uci, seed);
      sim.run(9);
      sim.dispatch({ type: 'coachStaff', staffId: nurse(sim).id });
      sim.run(4);
      for (const c of sim.state.bedside.sessions[0]?.contacts ?? []) seen.push(c.before, c.after);
      real += sim.state.stats.hygieneActions;
      of += sim.state.stats.hygieneOpportunities;
    }
    expect(mean(seen.map(Number))).toBeGreaterThan(real / of + 0.15);
  });
});

describe('mirar una vía de cerca', () => {
  /** Paciente con una vía y una flebitis que nadie ha visto. */
  function withPhlebitis(sim: Sim, grade: 1 | 2 | 3): Patient {
    const p = Object.values((sim.state as SimState).patients).find((x) => x.lines)!;
    p.outcome = 'discharge';
    p.plannedLeaveTick = sim.state.endTick;
    p.lines!.pvc = {
      insertedTick: sim.state.tick,
      phlebitis: { onsetTick: sim.state.tick, grade, seen: false },
    };
    return p;
  }

  it('dice el grado y deja la flebitis a la vista', () => {
    const sim = createSim(medicina, 4);
    const p = withPhlebitis(sim, 2);
    const lines = () => sim.getView().beds.find((b) => b.patient?.id === p.id)!.patient!.lines!;
    expect(lines()).toMatchObject({ localSigns: false, inspected: null });
    expect(act(sim, { type: 'inspectLine', patientId: p.id })).toBeNull();
    expect(lines()).toMatchObject({ localSigns: true, inspected: { grade: 2 } });
    expect(act(sim, { type: 'inspectLine', patientId: p.id })).toBe('alreadyChecked');
    // Al retirarla, lo visto deja de valer.
    expect(act(sim, { type: 'removeLine', patientId: p.id, line: 'pvc' })).toBeNull();
    expect(lines().inspected).toBeNull();
    expect(act(sim, { type: 'inspectLine', patientId: p.id })).toBe('noLine');
  });

  it('en una vía sana dice que está bien, y sin vías en el escenario no hace nada', () => {
    const sim = createSim(medicina, 4);
    const p = withPhlebitis(sim, 1);
    p.lines!.pvc!.phlebitis = null;
    expect(act(sim, { type: 'inspectLine', patientId: p.id })).toBeNull();
    const l = sim.getView().beds.find((b) => b.patient?.id === p.id)!.patient!.lines!;
    expect(l).toMatchObject({ localSigns: false, inspected: { grade: 0 } });
    const other = createSim(uci, 4);
    const id = Object.keys(other.state.patients)[0]!;
    expect(act(other, { type: 'inspectLine', patientId: id })).toBe('noLines');
  });
});

describe('hisopo del entorno', () => {
  const dirty = (sim: Sim, bedId: string, site: 'bed' | 'sink', strainId: string) => {
    const st = sim.state as SimState;
    const bed = st.beds.find((b) => b.id === bedId)!;
    const c = (site === 'bed' ? st.environment.surfaces[bedId] : st.environment.sinks[bed.roomId])![kpc]!;
    c.level = 1;
    c.strainId = strainId;
  };

  it('tarda dos o tres días y su aislado se puede tipar con el de un paciente', () => {
    let positives = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const sim = createSim(uci, seed);
      dirty(sim, 'B01', 'sink', 'cepa-x');
      expect(act(sim, { type: 'swab', bedId: 'B01', site: 'sink' })).toBeNull();
      expect(act(sim, { type: 'swab', bedId: 'B01', site: 'sink' })).toBe('alreadyOrdered');
      expect(sim.getView().bedside.swabs[0]!.pathogens).toBeNull();
      sim.run(def.swab.turnaround.min - 2);
      expect(sim.getView().bedside.swabs[0]!.pathogens).toBeNull();
      sim.run(def.swab.turnaround.max - def.swab.turnaround.min + 3);
      const v = sim.getView();
      const found = v.bedside.swabs[0]!.pathogens!;
      const iso = v.lab.isolates.find((i) => i.place);
      expect(found.includes(kpc)).toBe(iso !== undefined);
      if (!iso) continue;
      positives++;
      expect(iso).toMatchObject({ patientId: '', place: { bedId: 'B01', site: 'sink' } });
      expect(JSON.stringify(v)).not.toContain('cepa-x');
      // Con el de un paciente de la misma cepa, el tipado dice que son el mismo clon.
      const st = sim.state as SimState;
      st.lab.isolates.P = {
        id: 'P',
        pathogen: kpc,
        patientId: 'P0001',
        takenTick: st.tick,
        strainId: 'cepa-x',
      };
      expect(act(sim, { type: 'requestTyping', isolateIds: ['P', iso.id] })).toBeNull();
      sim.run(20 * TICKS_PER_DAY);
      const typed = sim.getView().lab.typingResults[0]!;
      expect(typed.clusters.P).toBe(typed.clusters[iso.id]);
    }
    expect(positives).toBeGreaterThan(5);
  });

  it('en un sitio limpio no crece nada', () => {
    const sim = createSim(uci, 3);
    const st = sim.state as SimState;
    for (const c of Object.values(st.environment.surfaces.B04!))
      Object.assign(c, { level: 0, strainId: null });
    expect(act(sim, { type: 'swab', bedId: 'B04', site: 'bed' })).toBeNull();
    sim.run(def.swab.turnaround.max + 1);
    expect(sim.getView().bedside.swabs[0]!.pathogens).toEqual([]);
    expect(act(sim, { type: 'swab', bedId: 'X1', site: 'bed' })).toBe('unknownBed');
  });
});

describe('a pie de cama: reglas comunes', () => {
  it('la vista no dice qué quedó sin limpiar hasta que alguien lo mira', () => {
    const sim = playStrategy(uci, 12, 'reasonable', 30 * TICKS_PER_DAY);
    const v = sim.getView();
    for (const b of v.beds)
      if (b.terminal && sim.state.bedside.terminal[b.id]!.checkedTick === null)
        expect(b.terminal.missed).toBeNull();
    expect(v.bedside.checks.length).toBeGreaterThan(2);
    expect(JSON.stringify(v.bedside)).not.toContain('strainId');
  });

  it('la partida se reproduce igual con estas acciones en el registro', () => {
    const sim = playStrategy(medicina, 31, 'expert', 40 * TICKS_PER_DAY);
    expect(sim.state.actionLog.some((l) => l.action.type === 'coachStaff')).toBe(true);
    expect(sim.state.actionLog.some((l) => l.action.type === 'checkCleaning')).toBe(true);
    const again = replay(medicina, 31, sim.state.actionLog, sim.state.tick, { ignoreGameOver: true });
    expect(again.hash()).toBe(sim.hash());
  });
});

describe('rastro para el informe final', () => {
  it('sabe quién estuvo en cada cama y de quién vino cada contagio', () => {
    const sim = createSim(uci, 17, { ignoreGameOver: true });
    sim.runToEnd();
    const { stays, transmissions } = sim.state.trace;
    const st = sim.state;
    // Una estancia abierta por cada ingresado, en su cama.
    const open = stays.filter((s) => s.to === null);
    expect(new Map(open.map((s) => [s.patientId, s.bedId]))).toEqual(
      new Map(Object.values(st.patients).map((p) => [p.id, p.bedId])),
    );
    // Nadie comparte cama a la vez.
    for (const a of stays)
      for (const b of stays)
        if (a !== b && a.bedId === b.bedId && a.from <= b.from)
          expect(a.to !== null && a.to <= b.from).toBe(true);
    const acquired = st.stats.acquisitions;
    expect(transmissions.length).toBe(acquired.hands + acquired.environment + acquired.sink);
    expect(transmissions.length).toBeGreaterThan(0);
    const knownSource = transmissions.filter((t) => t.from !== null);
    expect(knownSource.length).toBe(transmissions.length);
    for (const t of transmissions) {
      expect(t.from).not.toBe(t.patientId);
      expect(t.staffId !== null).toBe(t.route === 'hands');
      expect(stays.some((s) => s.patientId === t.from && s.from <= t.tick)).toBe(true);
    }
  });
});
