// Urgencias y radiología: la cola de la puerta, el pasillo y la mesa del TC.

import { describe, expect, it } from 'vitest';
import { buildDebrief, createSim, replay, type Sim } from '../src/engine';
import { crowded } from '../src/engine/frontdoor';
import { medicinaSarm } from '../src/scenarios';
import { medicinaEmergency } from '../src/scenarios/medicina-sarm/rules';

const truth = (sim: Sim) => sim.getTruth() as Sim['state'];

function play(seed: number, act?: (sim: Sim) => void): Sim {
  const sim = createSim(medicinaSarm, seed);
  while (sim.state.status === 'running') {
    act?.(sim);
    sim.step();
  }
  return sim;
}

describe('urgencias', () => {
  it('la cola crece de día, baja de noche y a veces se satura', () => {
    const sim = play(1);
    const fd = truth(sim).frontdoor!;
    expect(fd.peakWaiting).toBeGreaterThan(medicinaEmergency.boxes);
    expect(fd.crowdedHours).toBeGreaterThan(0);
    expect(fd.crowdedHours).toBeLessThan(truth(sim).tick / 2); // no está saturada media partida
  });

  it('con la urgencia saturada, alguien llega colonizado del pasillo', () => {
    let corridor = 0;
    for (const seed of [1, 2, 4, 5, 6]) corridor += truth(play(seed)).frontdoor!.corridorCases;
    expect(corridor).toBeGreaterThan(0);
    const sim = play(1);
    expect(truth(sim).stats.acquisitions.crowding).toBe(truth(sim).frontdoor!.corridorCases);
  });

  it('la prueba rápida de la puerta adelanta lo que se sabe, y se cobra', () => {
    const plain = play(3);
    const tested = play(3, (sim) => {
      if (sim.state.tick === 0) sim.dispatch({ type: 'setDoorScreening', enabled: true });
    });
    const fd = truth(tested).frontdoor!;
    expect(fd.doorScreening).toBe(true);
    expect(fd.doorTests).toBeGreaterThan(0);
    // Las muestras rápidas van por PCR aunque la planta criba por cultivo.
    const door = truth(tested).lab.results.filter((r) => r.reason === 'door');
    expect(door.length).toBeGreaterThan(0);
    expect(door.every((r) => r.method === 'pcr')).toBe(true);
    expect(truth(tested).meters.budget).toBeLessThan(truth(plain).meters.budget);
  });

  it('la vista enseña la cola pero no el estado de la mesa del TC', () => {
    const sim = createSim(medicinaSarm, 2);
    sim.run(24 * 10);
    const view = sim.getView().frontdoor!;
    expect(view.waiting).toBe(truth(sim).frontdoor!.waiting);
    expect(view.crowded).toBe(crowded(medicinaEmergency, truth(sim).frontdoor!));
    expect(Object.keys(view.imaging)).not.toContain('dirty');
    expect(Object.keys(view.imaging)).not.toContain('cases');
  });
});

describe('radiología', () => {
  it('la mesa del TC pasa el microorganismo de un paciente al siguiente', () => {
    let cases = 0;
    let onDirty = 0;
    for (const seed of [1, 2, 3, 4]) {
      const im = truth(play(seed)).frontdoor!.imaging;
      cases += im.cases;
      onDirty += im.onDirty;
      expect(im.studies).toBeGreaterThan(0);
    }
    expect(onDirty).toBeGreaterThan(0);
    expect(cases).toBeGreaterThan(0);
  });

  it('limpiar entre estudios corta esa vía y cuesta dinero', () => {
    let dirty = 0;
    let clean = 0;
    for (const seed of [1, 2, 3, 4]) {
      dirty += truth(play(seed)).frontdoor!.imaging.cases;
      clean += truth(
        play(seed, (sim) => {
          if (sim.state.tick === 0) sim.dispatch({ type: 'setImagingCleaning', enabled: true });
        }),
      ).frontdoor!.imaging.cases;
    }
    expect(clean).toBeLessThan(dirty);
  });

  it('«portadores al final» solo ordena a los que se conocen', () => {
    const sim = play(2, (s) => {
      if (s.state.tick === 0) {
        s.dispatch({ type: 'setImagingOrder', order: 'carriersLast' });
        s.dispatch({ type: 'setAdmissionScreening', enabled: true });
      }
    });
    expect(truth(sim).frontdoor!.imaging.order).toBe('carriersLast');
    // Sigue habiendo estudios con la mesa sucia: los portadores no detectados bajan cuando les toca.
    expect(truth(sim).frontdoor!.imaging.studies).toBeGreaterThan(0);
  });

  it('las órdenes quedan en el registro y la partida se reproduce igual', () => {
    const sim = play(5, (s) => {
      if (s.state.tick === 24) s.dispatch({ type: 'setDoorScreening', enabled: true });
      if (s.state.tick === 48) s.dispatch({ type: 'setImagingCleaning', enabled: true });
      if (s.state.tick === 72) s.dispatch({ type: 'setImagingOrder', order: 'carriersLast' });
    });
    const log = truth(sim).actionLog;
    const again = replay(medicinaSarm, 5, log, truth(sim).tick);
    expect((again.getTruth() as Sim['state']).frontdoor).toEqual(truth(sim).frontdoor);
  });

  it('el informe final cuenta la puerta y el sótano', () => {
    const d = buildDebrief(play(1));
    expect(d.frontdoor).not.toBeNull();
    expect(d.frontdoor!.studies).toBeGreaterThan(0);
    expect(d.frontdoor!.onDirty).toBeLessThanOrEqual(d.frontdoor!.studies);
  });
});
