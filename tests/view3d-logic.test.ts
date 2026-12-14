import { describe, expect, it } from 'vitest';
import { createSim, TICKS_PER_DAY, type SimView } from '../src/engine';
import { uciKpc } from '../src/scenarios';
import { daylight } from '../src/game/logic/daylight';
import { CONTACT_WINDOW, InvestigationLog, MAX_LINKS } from '../src/game/logic/investigation';
import {
  angleDelta,
  fitBox,
  frameAt,
  groundAt,
  nearestAzimuth,
  project,
  rad,
  settle,
  wallCover,
  wallCut,
} from '../src/game/logic/orbit';
import { occupancy, transfers } from '../src/game/logic/transfers';

const VIEW = { W: 1366, H: 768 };

describe('cámara en órbita', () => {
  it('encuadra la planta entera dentro de la zona libre, desde cualquier lado', () => {
    const area = { left: 290, top: 70, w: 680, h: 690 };
    const size = { w: 32, d: 13, height: 1 };
    for (const az of [0, 24, 79, 135, 180, 250, 310]) {
      const s = fitBox(size, area, VIEW, rad(az), rad(42), 20);
      for (const x of [0, size.w])
        for (const z of [0, size.d])
          for (const y of [0, size.height]) {
            const p = project({ x, y, z }, s, VIEW.H);
            expect(p.x + VIEW.W / 2).toBeGreaterThan(area.left + 10);
            expect(p.x + VIEW.W / 2).toBeLessThan(area.left + area.w - 10);
            expect(VIEW.H / 2 - p.y).toBeGreaterThan(area.top + 10);
            expect(VIEW.H / 2 - p.y).toBeLessThan(area.top + area.h - 10);
          }
    }
  });

  it('un punto encuadrado cae en su píxel, y el suelo bajo ese píxel es el mismo punto', () => {
    const p = { x: 5.5, y: 0.4, z: 9.5 };
    const s = frameAt(p, 400, 500, VIEW, 120, rad(100), rad(35));
    const at = project(p, s, VIEW.H);
    expect(at.x + VIEW.W / 2).toBeCloseTo(400, 6);
    expect(VIEW.H / 2 - at.y).toBeCloseTo(500, 6);
    const g = groundAt(400, 500, s, VIEW)!;
    expect(g.x).toBeCloseTo(p.x, 6);
    expect(g.z).toBeCloseTo(p.z, 6);
  });

  it('asentar el objetivo en el suelo no cambia la imagen', () => {
    const s = frameAt({ x: 5, y: 0.4, z: 3 }, 300, 600, VIEW, 90, rad(200), rad(30));
    const t = settle(s, VIEW.H);
    expect(t.target.y).toBeCloseTo(0.4, 6);
    const q = { x: 12, y: 1, z: 7 };
    const [a, b] = [project(q, s, VIEW.H), project(q, t, VIEW.H)];
    expect(b.x).toBeCloseTo(a.x, 6);
    expect(b.y).toBeCloseTo(a.y, 6);
    expect(b.depth).toBeCloseTo(a.depth, 6);
  });

  it('gira lo mínimo para ver una cama desde sus pies', () => {
    expect(nearestAzimuth(rad(24), 0, rad(58))).toBeCloseTo(rad(24));
    const az = nearestAzimuth(rad(24), Math.PI, rad(58));
    expect(Math.abs(angleDelta(az, Math.PI))).toBeCloseTo(rad(58));
  });

  it('recorta el muro exterior más cercano a la cámara y deja alto el del fondo', () => {
    for (const [az, near, far] of [
      [0, 's', 'n'],
      [90, 'e', 'w'],
      [180, 'n', 's'],
      [270, 'w', 'e'],
    ] as const) {
      expect(wallCut(near, rad(az))).toBe(true);
      expect(wallCut(far, rad(az))).toBe(false);
    }
  });
});

describe('recorte de muros', () => {
  it('es continuo en el acimut: sin saltos bruscos al girar la cámara', () => {
    for (const side of ['n', 's', 'w', 'e', 'along-x', 'along-z'] as const) {
      let prev = wallCover(side, 0);
      for (let a = 0.5; a <= 360; a += 0.5) {
        const c = wallCover(side, rad(a));
        expect(c).toBeGreaterThanOrEqual(0);
        expect(c).toBeLessThanOrEqual(1);
        expect(Math.abs(c - prev)).toBeLessThan(0.1);
        prev = c;
      }
    }
  });
});

describe('luz del día', () => {
  it('hay día a mediodía y noche de madrugada, y la medianoche no da saltos', () => {
    expect(daylight(13).day).toBe(1);
    expect(daylight(2).day).toBe(0);
    expect(daylight(23.99).day).toBeCloseTo(daylight(0).day, 2);
  });

  it('a ×4 la luz queda fija, para que el ciclo no parpadee', () => {
    for (let h = 0; h < 24; h++)
      expect(daylight(h, 4)).toEqual({ day: 1, warm: 0, sweep: expect.closeTo(0) });
  });
});

describe('cuaderno del investigador', () => {
  const sim = createSim(uciKpc, 7);
  sim.dispatch({ type: 'setAdmissionScreening', enabled: true });
  sim.dispatch({ type: 'setWeeklyScreening', enabled: true });
  const log = new InvestigationLog();
  let v: SimView = sim.getView();
  log.record(v);
  for (let i = 0; i < 40 * TICKS_PER_DAY && sim.state.status === 'running'; i++) {
    sim.step();
    v = sim.getView();
    log.record(v);
  }

  it('las estancias coinciden con la ocupación visible y no se solapan en una cama', () => {
    const open = log.stays.filter((s) => s.to === null);
    expect(new Map(open.map((s) => [s.patientId, s.bedId]))).toEqual(occupancy(v));
    for (const b of v.beds) {
      const mine = log.stays.filter((s) => s.bedId === b.id);
      for (let i = 1; i < mine.length; i++)
        expect(mine[i]!.from).toBeGreaterThanOrEqual(mine[i - 1]!.to ?? Infinity);
    }
  });

  it('solo señala positivos conocidos, aunque haya portadores sin detectar', () => {
    const f = log.findings(v, 'kpc', null);
    const known = v.beds
      .filter((b) => ['colonized', 'infected'].includes(b.patient?.known.kpc ?? ''))
      .map((b) => b.id);
    expect(f.positives).toEqual(known);
  });

  it('los vínculos unen camas ocupadas distintas; con una cama elegida, todos la tocan', () => {
    const beds = new Set(occupancy(v).values());
    const f = log.findings(v, 'kpc', null);
    expect(f.links.length).toBeGreaterThan(0);
    expect(f.links.length).toBeLessThanOrEqual(MAX_LINKS);
    for (const l of f.links) {
      expect(beds.has(l.a) && beds.has(l.b)).toBe(true);
      expect(l.a).not.toBe(l.b);
    }
    const bed = [...beds][0]!;
    const g = log.findings(v, 'kpc', bed);
    for (const l of g.links) expect([l.a, l.b]).toContain(bed);
    expect(g.focus?.route.at(-1)).toBe(bed);
    expect(CONTACT_WINDOW).toBeGreaterThan(0);
  });

  it('los traslados en camilla salen de la ocupación, y los fallecimientos no se animan', () => {
    const empty = transfers(new Map(), v);
    expect(empty).toHaveLength(v.occupied);
    expect(empty.every((t) => t.from === null)).toBe(true);
    expect(transfers(occupancy(v), v)).toEqual([]);
    const gone: SimView = {
      ...v,
      beds: v.beds.map((b) => ({ ...b, patient: null })),
      events: [...occupancy(v)].map(([patientId, bedId]) => ({
        type: 'death',
        tick: v.tick,
        patientId,
        bedId,
        cause: { kind: 'multiOrgan' },
      })),
    };
    expect(transfers(occupancy(v), gone)).toEqual([]);
    expect(transfers(occupancy(v), { ...gone, events: [] }).every((t) => t.to === null)).toBe(true);
  });
});

describe('temas visuales por escenario', () => {
  it('cada escenario de la campaña tiene un aspecto propio (suelos, paredes y entorno)', async () => {
    const { themeFor } = await import('../src/game/view3d/themes');
    const { CAMPAIGN_ORDER } = await import('../src/scenarios');
    const looks = CAMPAIGN_ORDER.map((id) => {
      const th = themeFor(id);
      return JSON.stringify([th.floors, th.wall, th.surroundings.seed]);
    });
    expect(new Set(looks).size).toBe(CAMPAIGN_ORDER.length);
    expect(themeFor('cirugia-isq').theatres.length).toBeGreaterThan(0);
  });
});
