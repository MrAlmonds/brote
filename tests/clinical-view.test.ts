import { describe, expect, it } from 'vitest';
import { createSim, TICKS_PER_DAY } from '../src/engine';
import { uciKpc } from '../src/scenarios';
import { NO_BUNDLES, bundleVisual } from '../src/game/logic/bedState';
import { StaffAgent, TIMING } from '../src/game/logic/agents';
import { buildLayout } from '../src/game/logic/layout';
import { PathCache } from '../src/game/logic/pathfinding';
import { Chibi } from '../src/game/view3d/characters';

const off = { active: false };
const on = { active: true };
const none = { cvc: off, urinary: off, mv: off, ssi: off };
const all = { cvc: on, urinary: on, mv: on, ssi: on };
const devices = { cvc: true, urinary: true, mv: true };

describe('bundles visibles en la cama', () => {
  it('sin dispositivo no se dibuja nada, se active o no el bundle', () => {
    expect(bundleVisual(null, all)).toEqual(NO_BUNDLES);
    expect(bundleVisual({ cvc: false, urinary: false, mv: false }, all)).toEqual(NO_BUNDLES);
  });

  it('con el bundle activo se ve cumplido; sin él, incumplido', () => {
    expect(bundleVisual(devices, all)).toEqual({
      headOfBed: 'raised',
      urineBag: 'hung',
      cvcDressing: 'clean',
    });
    expect(bundleVisual(devices, none)).toEqual({
      headOfBed: 'flat',
      urineBag: 'floor',
      cvcDressing: 'worn',
    });
    // Cada bundle es independiente.
    expect(bundleVisual(devices, { ...none, mv: on })).toEqual({
      headOfBed: 'raised',
      urineBag: 'floor',
      cvcDressing: 'worn',
    });
  });

  it('sale de lo que se ve en la planta (dispositivos y decisiones), nunca del estado real', () => {
    const s = createSim(uciKpc, 5);
    for (let t = 0; t < 3 * TICKS_PER_DAY; t++) s.step();
    const v = s.getView();
    for (const b of v.beds) {
      const out = bundleVisual(b.patient?.devices ?? null, v.levers.bundles);
      expect(out.headOfBed === null).toBe(!b.patient?.devices.mv);
      expect(out.urineBag === null).toBe(!b.patient?.devices.urinary);
      expect(out.cvcDressing === null).toBe(!b.patient?.devices.cvc);
    }
  });
});

describe('gestos del personal', () => {
  const sim = createSim(uciKpc, 3);
  const layout = buildLayout(sim.map);

  it('guarda la proporción de los gestos reales: la limpieza terminal dura más que la de rutina', () => {
    expect(TIMING.rub).toBeGreaterThan(TIMING.care);
    expect(TIMING.dress).toBeGreaterThanOrEqual(TIMING.rub);
    expect(TIMING.terminalClean).toBeGreaterThan(TIMING.clean);
  });

  it('la limpiadora sabe qué limpia y dónde mientras lo hace, y el avance del gesto va de 0 a 1', () => {
    const ctx = { layout, paths: new PathCache(layout.walkable) };
    const bed = layout.beds[0]!;
    const idle = layout.idleSpots[0]!;
    const a = new StaffAgent('c', 'cleaner', 0, idle, idle);
    a.enqueue([
      { bedId: bed.id, kind: 'clean', hygieneBefore: true, hygieneAfter: true, gown: false, cleaning: 'uv' },
    ]);
    let seen = false;
    let last = -1;
    let wiping = 0;
    for (let i = 0; i < 600; i++) {
      a.update(0.02, ctx);
      const p = a.phaseProgress;
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThanOrEqual(1);
      const job = a.cleaningJob;
      if (job) {
        seen = true;
        expect(job).toEqual({ bedId: bed.id, kind: 'uv' });
      }
      if (a.pose === 'wipe') wiping += 0.02;
      if (a.pose === 'rub') last = p;
    }
    expect(seen).toBe(true);
    expect(last).toBeGreaterThan(0.8);
    expect(wiping).toBeCloseTo(TIMING.terminalClean, 1);
    expect(a.cleaningJob).toBeNull();
  });

  it('la fricción pasa por posturas distintas a lo largo del gesto', () => {
    const c = new Chibi('nurse', 0);
    const arms = new Set<string>();
    for (const p of [0.05, 0.2, 0.4, 0.55, 0.7, 0.95]) {
      c.update('rub', 1, 0, 0.016, true, p);
      const rot: string[] = [];
      c.root.traverse((o) => rot.push(`${o.rotation.x.toFixed(2)},${o.rotation.z.toFixed(2)}`));
      arms.add(rot.join('|'));
    }
    expect(arms.size).toBe(6);
  });
});
