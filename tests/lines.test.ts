import { describe, expect, it } from 'vitest';
import { createSim, EVENT_SPECS, playStrategy, reviewLines, TICKS_PER_DAY, type Sim } from '../src/engine';
import { openDialog } from '../src/engine/events';
import type { Patient } from '../src/engine/types';
import { medicinaSarm, uciKpc } from '../src/scenarios';

// Sin eventos con diálogo: aquí solo importa la cadena de vías.
const scenario = { ...medicinaSarm, events: [] };
const def = scenario.lines!;

/** Paciente ingresado con vía periférica y flebitis, listo para una cadena controlada. */
function withLine(sim: Sim): Patient {
  const p = Object.values(sim.state.patients).find((x) => x.lines)!;
  p.outcome = 'discharge';
  p.deathCause = null;
  p.plannedLeaveTick = sim.state.endTick;
  p.lines!.pvc = { insertedTick: sim.state.tick, phlebitis: null };
  return p;
}

/** Bacteriemia en curso con la etapa pedida (sin pasar por el azar). */
function inject(
  sim: Sim,
  p: Patient,
  opts: { stage?: 'bacteremia' | 'endocarditis' | 'metastatic'; resistant?: boolean } = {},
): void {
  p.lines!.bacteremia = {
    onsetTick: sim.state.tick,
    source: 'pvc',
    resistant: opts.resistant ?? false,
    stage: opts.stage ?? 'bacteremia',
    stageTick: sim.state.tick,
    focusRemovedTick: null,
    clearedTick: null,
    febrile: true,
    resolved: null,
    relapses: 0,
  };
}

/** Sin azar de muerte ni de progresión: solo queremos ver el tratamiento y el diagnóstico. */
const calm = (s: typeof scenario) => ({
  ...s,
  lines: {
    ...s.lines!,
    course: {
      ...s.lines!.course,
      toEndocarditisPerDay: { untreated: 0, treated: 0 },
      toMetastaticPerDay: { untreated: 0, treated: 0 },
      deathPerDay: { untreated: 0, treated: 0 },
      complicatedDeathPerDay: { untreated: 0, treated: 0 },
    },
  },
});

describe('vías, flebitis y bacteriemia', () => {
  it('solo existen en los escenarios que las modelan', () => {
    const uci = createSim({ ...uciKpc, events: [] }, 3);
    uci.run(48);
    expect(uci.state.lines).toBeUndefined();
    expect(Object.values(uci.state.patients).every((p) => p.lines === undefined)).toBe(true);
    expect(createSim(scenario, 3).state.lines).toBeDefined();
  });

  it('es determinista: misma semilla y mismas acciones, mismo estado', () => {
    const a = playStrategy(scenario, 7, 'expert', 30 * TICKS_PER_DAY);
    const b = playStrategy(scenario, 7, 'expert', 30 * TICKS_PER_DAY);
    expect(a.hash()).toBe(b.hash());
  });

  it('la flebitis aparece, y con ella la cadena hasta la bacteriemia, endocarditis incluida', () => {
    let phlebitis = 0;
    let bacteremias = 0;
    let endocarditis = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const sim = createSim(scenario, seed);
      sim.runToEnd();
      phlebitis += sim.state.stats.phlebitis;
      bacteremias += sim.state.stats.bacteremias;
      endocarditis += sim.state.stats.endocarditis;
      for (const p of [...Object.values(sim.state.patients), ...sim.state.departed]) {
        const kinds = p.lines?.chain.map((c) => c.kind) ?? [];
        // Cada bacteriemia por una vía periférica viene de una flebitis anterior; la endocarditis, de una bacteriemia.
        const bc = p.lines?.bacteremia;
        if (bc?.source === 'pvc') expect(kinds.indexOf('phlebitis')).toBeGreaterThanOrEqual(0);
        if (kinds.includes('endocarditis'))
          expect(kinds.indexOf('bacteremia')).toBeLessThan(kinds.indexOf('endocarditis'));
      }
    }
    expect(phlebitis).toBeGreaterThan(50);
    expect(bacteremias).toBeGreaterThan(5);
    expect(endocarditis).toBeGreaterThan(0);
  });

  it('el jugador solo ve los signos que la enfermería ha notado, nunca el grado ni el microorganismo', () => {
    const sim = createSim(calm(scenario), 4);
    const p = withLine(sim);
    p.lines!.pvc!.phlebitis = { onsetTick: sim.state.tick, grade: 3, seen: false };
    const view = () => sim.getView().beds.find((b) => b.id === p.bedId)!.patient!.lines!;
    expect(view().localSigns).toBe(false);
    expect(view().pvc).toBe(true);
    p.lines!.pvc!.phlebitis.seen = true;
    expect(view().localSigns).toBe(true);
    inject(sim, p, { resistant: true });
    const text = JSON.stringify(view());
    expect(text).not.toContain('grade');
    expect(view().organism).toBe('unknown'); // hasta el antibiograma
    expect(view().bloodstream).toBe('none'); // hasta que haya hemocultivos
    expect(view().febrile).toBe(true); // lo que sí se ve en planta
  });

  it('retirar la vía la quita y un segundo intento se rechaza', () => {
    const sim = createSim(scenario, 5);
    const p = withLine(sim);
    sim.dispatch({ type: 'removeLine', patientId: p.id, line: 'pvc' });
    sim.step();
    expect(sim.state.patients[p.id]?.lines?.pvc).toBeNull();
    sim.dispatch({ type: 'removeLine', patientId: p.id, line: 'pvc' });
    sim.step();
    expect(sim.state.actionLog.at(-1)?.rejected).toBe('noLine');
  });

  it('la vía retirada no vuelve a aparecer el mismo día', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const sim = createSim(scenario, seed);
      const p = withLine(sim);
      sim.run(5);
      if (!p.lines!.pvc) continue;
      sim.dispatch({ type: 'removeLine', patientId: p.id, line: 'pvc' });
      sim.step();
      for (let h = 0; h < 22; h++) {
        expect(sim.state.patients[p.id]?.lines?.pvc ?? null).toBeNull();
        sim.step();
      }
    }
  });

  it('práctica habitual: enfermería retira la vía con signos ya vistos, pero nunca el mismo día', () => {
    let removed = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const sim = createSim(calm(scenario), seed);
      const p = withLine(sim);
      const t0 = sim.state.tick;
      p.lines!.pvc!.phlebitis = { onsetTick: t0, grade: 1, seen: true };
      sim.state.lines!.known[p.id] = {
        inspected: null,
        phlebitisSeenTick: t0,
        organism: 'unknown',
        bloodstream: 'none',
        endocarditis: false,
        metastatic: false,
      };
      sim.run(23);
      expect(p.lines!.pvc?.insertedTick).toBe(t0);
      sim.run(3 * TICKS_PER_DAY);
      if (p.lines!.pvc?.insertedTick !== t0) removed++;
    }
    expect(removed).toBeGreaterThan(15);
  });

  it('una vía nueva en otro sitio no es el foco: el control del foco no se deshace', () => {
    const sim = createSim(calm(scenario), 21);
    const p = withLine(sim);
    p.devices.cvc = false;
    inject(sim, p);
    sim.dispatch({ type: 'removeLine', patientId: p.id, line: 'pvc' });
    sim.run(TICKS_PER_DAY + 1);
    const removedAt = p.lines!.bacteremia!.focusRemovedTick;
    expect(removedAt).not.toBeNull();
    p.lines!.pvc = { insertedTick: sim.state.tick, phlebitis: null };
    sim.state.lines!.known[p.id]!.bloodstream = 'confirmed';
    sim.run(2 * TICKS_PER_DAY);
    expect(p.lines!.bacteremia!.focusRemovedTick).toBe(removedAt);
    // Tampoco la retira el control del foco habitual: ya no es la causa.
    expect(p.lines!.chain.filter((c) => c.kind === 'lineRemoved')).toHaveLength(1);
  });

  it('con la bacteriemia confirmada, el equipo médico acaba retirando el catéter aunque nadie lo pida', () => {
    let gone = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const sim = createSim(calm(scenario), seed);
      const p = withLine(sim);
      p.devices.cvc = true;
      p.lines!.pvc = null;
      inject(sim, p);
      p.lines!.bacteremia!.source = 'cvc';
      sim.dispatch({ type: 'bloodCultures', patientId: p.id });
      sim.run(9 * TICKS_PER_DAY);
      if (p.lines!.bacteremia!.focusRemovedTick !== null) gone++;
    }
    expect(gone).toBeGreaterThan(14);
  });

  it('sin fiebre se piden hemocultivos más tarde, pero se acaban pidiendo', () => {
    const wait = (febrile: boolean) => {
      let total = 0;
      for (let seed = 1; seed <= 25; seed++) {
        const sim = createSim(calm(scenario), seed);
        const p = withLine(sim);
        p.lines!.pvc = null;
        inject(sim, p);
        p.lines!.bacteremia!.febrile = febrile;
        let h = 0;
        while (h < 20 * TICKS_PER_DAY && !sim.state.lines!.cultures.some((c) => c.patientId === p.id)) {
          sim.step();
          h++;
        }
        expect(h).toBeLessThan(20 * TICKS_PER_DAY);
        total += h;
      }
      return total / 25;
    };
    expect(wait(false)).toBeGreaterThan(wait(true));
  });

  it('con la bacteriemia confirmada, los controles son cada 48 horas como mucho', () => {
    const sim = createSim(calm(scenario), 6);
    const p = withLine(sim);
    p.lines!.pvc = null;
    inject(sim, p, { resistant: true });
    p.lines!.therapy = { regimen: 'betalactam', sinceTick: sim.state.tick, daysDone: 0 }; // no lo cubre: sigue positivo
    sim.run(12 * TICKS_PER_DAY);
    const taken = sim.state.lines!.cultures.filter((c) => c.patientId === p.id).map((c) => c.takenTick);
    expect(taken.length).toBeGreaterThan(1);
    const confirmed = sim.state.lines!.cultures.find((c) => c.patientId === p.id && c.positive)!;
    const after = taken.filter((t) => t >= confirmed.takenTick);
    for (let i = 1; i < after.length; i++) expect(after[i]! - after[i - 1]!).toBeGreaterThanOrEqual(48);
  });

  it('la frecuencia de las bacteriemias se amplifica con un solo parámetro', () => {
    const count = (amplification: number) => {
      const sc = {
        ...scenario,
        lines: { ...def, bacteremia: { ...def.bacteremia, amplification } },
      };
      let n = 0;
      for (let seed = 1; seed <= 6; seed++) {
        const sim = createSim(sc, seed);
        sim.runToEnd();
        n += sim.state.stats.bacteremias;
      }
      return n;
    };
    expect(count(0)).toBe(0);
    expect(count(1)).toBeLessThan(count(def.bacteremia.amplification) / 3);
  });

  it('un hemocultivo positivo se ve con retraso y el antibiograma, después', () => {
    const sim = createSim(calm(scenario), 6);
    const p = withLine(sim);
    inject(sim, p, { resistant: true });
    const t0 = sim.state.tick;
    sim.dispatch({ type: 'bloodCultures', patientId: p.id });
    sim.step();
    const bl = () => sim.getView().beds.find((b) => b.id === p.bedId)!.patient!.lines!;
    expect(bl().pendingCultures).toBe(1);
    expect(bl().bloodstream).toBe('suspected');
    let gram = -1;
    let abg = -1;
    for (let i = 0; i < 120; i++) {
      sim.step();
      if (gram < 0 && bl().bloodstream === 'confirmed') gram = sim.state.tick - t0;
      if (abg < 0 && bl().organism !== 'unknown') abg = sim.state.tick - t0;
    }
    expect(gram).toBeGreaterThanOrEqual(def.diagnosis.gramTurnaround.min);
    expect(abg).toBeGreaterThan(gram);
    expect(bl().organism).toBe('resistant');
  });

  it('un curso corto no cura una endocarditis sin diagnosticar: recae', () => {
    const sim = createSim(calm(scenario), 8);
    const p = withLine(sim);
    p.lines!.pvc = null; // foco ya fuera
    inject(sim, p, { stage: 'endocarditis' });
    sim.dispatch({ type: 'startTherapy', patientId: p.id, regimen: 'betalactam' });
    sim.run((def.course.courseDays.uncomplicated + 2) * TICKS_PER_DAY);
    const bc = sim.state.patients[p.id]!.lines!.bacteremia!;
    expect(bc.relapses).toBeGreaterThan(0);
    expect(bc.resolved).toBeNull();
    expect(p.lines!.chain.some((c) => c.kind === 'relapse')).toBe(true);
  });

  it('con la endocarditis diagnosticada, el curso se alarga y se cura', () => {
    const sim = createSim(calm(scenario), 8);
    const p = withLine(sim);
    p.lines!.pvc = null;
    inject(sim, p, { stage: 'endocarditis' });
    sim.dispatch({ type: 'startTherapy', patientId: p.id, regimen: 'betalactam' });
    sim.dispatch({ type: 'orderImaging', patientId: p.id, test: 'tee' });
    // La sensibilidad no es del 100 %: se repite hasta verla (el jugador haría lo mismo si la fiebre sigue).
    for (let i = 0; i < 4 && !sim.state.lines!.known[p.id]?.endocarditis; i++) {
      sim.run(3 * TICKS_PER_DAY);
      if (!sim.state.lines!.known[p.id]?.endocarditis)
        sim.dispatch({ type: 'orderImaging', patientId: p.id, test: 'tee' });
    }
    expect(sim.state.lines!.known[p.id]?.endocarditis).toBe(true);
    sim.run((def.course.courseDays.complicated + 3) * TICKS_PER_DAY);
    const bc =
      sim.state.patients[p.id]?.lines?.bacteremia ??
      sim.state.departed.find((d) => d.id === p.id)?.lines?.bacteremia;
    expect(bc?.resolved).toBe('cured');
  });

  it('un MRSA no se cura con betalactámico, y un glicopéptido sobre un sensible cuenta como uso innecesario', () => {
    const a = createSim(calm(scenario), 9);
    const pa = withLine(a);
    pa.lines!.pvc = null;
    inject(a, pa, { resistant: true });
    a.dispatch({ type: 'startTherapy', patientId: pa.id, regimen: 'betalactam' });
    a.run(10 * TICKS_PER_DAY);
    expect(pa.lines!.bacteremia!.clearedTick).toBeNull();

    const b = createSim(calm(scenario), 9);
    const pb = withLine(b);
    pb.lines!.pvc = null;
    inject(b, pb, { resistant: false });
    b.dispatch({ type: 'startTherapy', patientId: pb.id, regimen: 'glycopeptide' });
    b.run(5 * TICKS_PER_DAY);
    expect(b.state.lines!.needlessBroadDays).toBeGreaterThan(0);
    expect(b.state.lines!.pressure).toBeGreaterThan(0);
  });

  it('desescalar no reinicia el curso; corregir un tratamiento que no cubría, sí', () => {
    const run = (organism: 'susceptible' | 'resistant', from: 'betalactam' | 'glycopeptide') => {
      const sim = createSim(calm(scenario), 9);
      const p = withLine(sim);
      p.lines!.pvc = null;
      inject(sim, p, { resistant: organism === 'resistant' });
      sim.dispatch({ type: 'startTherapy', patientId: p.id, regimen: from });
      sim.run(4 * TICKS_PER_DAY);
      sim.state.lines!.known[p.id]!.organism = organism;
      const before = p.lines!.therapy!.daysDone;
      expect(before).toBeGreaterThan(2);
      sim.dispatch({
        type: 'startTherapy',
        patientId: p.id,
        regimen: from === 'betalactam' ? 'glycopeptide' : 'betalactam',
      });
      sim.step();
      return p.lines!.therapy!.daysDone - before;
    };
    expect(run('susceptible', 'glycopeptide')).toBeGreaterThanOrEqual(0);
    expect(run('resistant', 'betalactam')).toBeLessThan(0);
  });

  it('con una bacteriemia sin resolver, el paciente no recibe el alta', () => {
    const sim = createSim(calm(scenario), 10);
    const p = withLine(sim);
    inject(sim, p);
    p.plannedLeaveTick = sim.state.tick + 2;
    sim.run(5 * TICKS_PER_DAY);
    expect(sim.state.patients[p.id]).toBeDefined();
  });

  it('la revisión sistemática reduce las flebitis y las bacteriemias', () => {
    let off = 0;
    let on = 0;
    let bOff = 0;
    let bOn = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const a = createSim(scenario, seed);
      a.runToEnd();
      off += a.state.stats.phlebitis;
      bOff += a.state.stats.bacteremias;
      const b = createSim(scenario, seed);
      b.dispatch({ type: 'setLineCare', enabled: true });
      b.runToEnd();
      on += b.state.stats.phlebitis;
      bOn += b.state.stats.bacteremias;
    }
    expect(on).toBeLessThan(off);
    expect(bOn).toBeLessThanOrEqual(bOff);
  });

  it('actuar bien salva vidas: la estrategia experta tiene menos bacteriemias mortales que no hacer nada', () => {
    let nothing = 0;
    let expert = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const count = (sim: Sim) =>
        [...Object.values(sim.state.patients), ...sim.state.departed].filter(
          (p) => p.lines?.bacteremia?.resolved === 'died',
        ).length;
      nothing += count(playStrategy(scenario, seed, 'nothing'));
      expert += count(playStrategy(scenario, seed, 'expert'));
    }
    expect(expert).toBeLessThan(nothing);
  });

  it('la muerte por bacteriemia consta como infección si los hemocultivos la confirmaron', () => {
    const sim = createSim(calm(scenario), 11);
    const p = withLine(sim);
    inject(sim, p);
    p.outcome = 'death';
    p.attributableDeath = true;
    p.deathCause = { kind: 'infection', site: 'bloodstream', pathogen: scenario.pathogens[0]!.id };
    p.plannedLeaveTick = sim.state.tick + 2;
    sim.state.lines!.known[p.id] = {
      inspected: null,
      phlebitisSeenTick: null,
      organism: 'unknown',
      bloodstream: 'confirmed',
      endocarditis: false,
      metastatic: false,
    };
    let cause: string | undefined;
    for (let i = 0; i < 6 && !cause; i++) {
      sim.step();
      const e = sim.getView().events.find((x) => x.type === 'death');
      if (e && 'cause' in e) cause = e.cause.kind;
    }
    expect(cause).toBe('infection');
  });

  it('el informe señala dónde se podía cortar la cadena', () => {
    // Una cadena montada a mano: vía larga, flebitis sin ver, sin hemocultivo, sin tratamiento.
    const sim = createSim(calm(scenario), 12);
    const p = withLine(sim);
    const t0 = sim.state.tick;
    p.lines!.chain.push(
      { tick: t0, kind: 'lineLong', detail: 9 },
      { tick: t0, kind: 'phlebitis', detail: 2 },
    );
    inject(sim, p);
    p.lines!.chain.push({ tick: t0 + 24 * 3, kind: 'bacteremia', detail: 'pvc' });
    p.lines!.bacteremia!.onsetTick = t0 + 24 * 3;
    const r = reviewLines(sim.state, scenario)!;
    const c = r.cases.find((x) => x.patientId === p.id)!;
    const kinds = c.breakpoints.map((b) => b.kind);
    expect(kinds).toContain('longDwell');
    expect(kinds).toContain('neverSeen');
    expect(kinds).toContain('lateTherapy');
    expect(kinds).toContain('focusKept');
    expect(c.outcome).toBe('ongoing');
    // El informe dice cuánto se ha exagerado la frecuencia y cada cuánto pasaría de verdad.
    expect(r.reality.amplification).toBe(def.bacteremia.amplification);
    expect(r.reality.monthsPerCase).toBeGreaterThanOrEqual(6);
    expect(r.reality.monthsPerCase).toBeLessThanOrEqual(14);
  });

  it('PROA: con el antibiograma de un sensible, el glicopéptido pasa a betalactámico', () => {
    let switched = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const sim = createSim(calm(scenario), seed);
      const p = withLine(sim);
      p.lines!.pvc = null;
      inject(sim, p, { resistant: false });
      sim.dispatch({ type: 'setStewardship', enabled: true });
      sim.dispatch({ type: 'startTherapy', patientId: p.id, regimen: 'glycopeptide' });
      sim.dispatch({ type: 'bloodCultures', patientId: p.id });
      // El programa tarda en ponerse en marcha; cuando lo hace, revisa también lo que ya estaba pautado.
      sim.run((scenario.interventions.stewardship.delayDays + 4) * TICKS_PER_DAY);
      // Uno de cada diez hemocultivos sale negativo aunque haya bacteriemia: ahí no hay antibiograma que valga.
      if (sim.state.lines!.known[p.id]!.organism === 'unknown') continue;
      expect(p.lines!.therapy?.regimen).toBe('betalactam');
      switched++;
    }
    expect(switched).toBeGreaterThan(8);
  });

  it('el informe de una partida bien llevada tiene menos puntos evitables que la de no hacer nada', () => {
    const avoidable = (id: 'nothing' | 'expert') => {
      let n = 0;
      for (let seed = 1; seed <= 6; seed++) {
        const r = reviewLines(playStrategy(scenario, seed, id).state, scenario)!;
        n += r.cases.reduce((a, c) => a + c.breakpoints.length, 0);
      }
      return n;
    };
    expect(avoidable('expert')).toBeLessThan(avoidable('nothing'));
  });

  describe('casos clínicos', () => {
    function open(sim: Sim, id: 'redLine' | 'feverCase' | 'echoRequest') {
      const state = sim.getTruth() as Sim['state'];
      const d = openDialog({ state, scenario, tick: state.tick, events: [], streams: undefined }, id);
      return d;
    }
    const answer = (sim: Sim, dialogId: string, option: string) => {
      sim.dispatch({ type: 'resolveEvent', dialogId, option });
      sim.step();
    };

    it('la vía enrojecida: retirarla y pedir hemocultivos la deja a la vista y sin vía', () => {
      const sim = createSim(calm(scenario), 13);
      const p = withLine(sim);
      p.lines!.pvc!.phlebitis = { onsetTick: sim.state.tick, grade: 2, seen: false };
      expect(EVENT_SPECS.redLine.requires!(sim.state)).toBe(true);
      const d = open(sim, 'redLine');
      expect(d.data.patientId).toBe(p.id);
      answer(sim, d.id, 'removeAndSample');
      expect(sim.state.patients[p.id]!.lines!.pvc).toBeNull();
      expect(sim.state.lines!.known[p.id]!.phlebitisSeenTick).not.toBeNull();
      expect(sim.state.lines!.cultures.some((c) => c.patientId === p.id)).toBe(true);
    });

    it('esperar deja la vía puesta, pero ya se ha visto', () => {
      const sim = createSim(calm(scenario), 13);
      const p = withLine(sim);
      p.lines!.pvc!.phlebitis = { onsetTick: sim.state.tick, grade: 2, seen: false };
      answer(sim, open(sim, 'redLine').id, 'watch');
      expect(sim.state.patients[p.id]!.lines!.pvc).not.toBeNull();
      expect(sim.state.patients[p.id]!.lines!.pvc!.phlebitis!.seen).toBe(true);
    });

    it('fiebre con vía: hemocultivos y glicopéptido empírico', () => {
      const sim = createSim(calm(scenario), 14);
      const p = withLine(sim);
      inject(sim, p);
      expect(EVENT_SPECS.feverCase.requires!(sim.state)).toBe(true);
      answer(sim, open(sim, 'feverCase').id, 'cultureAndTherapy');
      expect(sim.state.patients[p.id]!.lines!.therapy?.regimen).toBe('glycopeptide');
      expect(sim.state.lines!.cultures.length).toBeGreaterThan(0);
      // Con los hemocultivos en marcha, el aviso («no se han pedido hemocultivos») ya no puede salir.
      expect(EVENT_SPECS.feverCase.requires!(sim.state)).toBe(false);
    });

    it('un enrojecimiento leve no es motivo de aviso: la supervisora llama cuando la vía está roja y dura', () => {
      const sim = createSim(calm(scenario), 13);
      for (const x of Object.values(sim.state.patients)) if (x.lines?.pvc) x.lines.pvc.phlebitis = null;
      const p = withLine(sim);
      p.lines!.pvc!.phlebitis = { onsetTick: sim.state.tick, grade: 1, seen: false };
      expect(EVENT_SPECS.redLine.requires!(sim.state)).toBe(false);
      p.lines!.pvc!.phlebitis.grade = 2;
      expect(EVENT_SPECS.redLine.requires!(sim.state)).toBe(true);
    });

    it('con S. aureus en sangre confirmado, el aviso del ecocardiograma pide la prueba', () => {
      const sim = createSim(calm(scenario), 15);
      const p = withLine(sim);
      inject(sim, p, { stage: 'endocarditis' });
      sim.state.lines!.known[p.id] = {
        inspected: null,
        phlebitisSeenTick: null,
        organism: 'susceptible',
        bloodstream: 'confirmed',
        endocarditis: false,
        metastatic: false,
      };
      expect(EVENT_SPECS.echoRequest.requires!(sim.state)).toBe(true);
      answer(sim, open(sim, 'echoRequest').id, 'tee');
      expect(sim.state.lines!.imaging.some((o) => o.patientId === p.id && o.test === 'tee')).toBe(true);
    });

    it('los avisos no salen en escenarios sin vías', () => {
      const sim = createSim({ ...uciKpc, events: [] }, 3);
      sim.run(24);
      for (const id of ['redLine', 'feverCase', 'echoRequest'] as const)
        expect(EVENT_SPECS[id].requires!(sim.state)).toBe(false);
    });
  });
});
