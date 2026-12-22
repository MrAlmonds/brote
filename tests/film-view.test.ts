import { describe, expect, it } from 'vitest';
import {
  buildDebrief,
  createSim,
  filmReel,
  playStrategy,
  type Debrief,
  type ScenarioDef,
  type Sim,
  type StrategyId,
} from '../src/engine';
import {
  advanceFilm,
  alongPath,
  COMET_MS,
  cometProgress,
  filmDays,
  filmFacts,
  filmFrame,
  filmIndex,
  filmMap,
  filmPath,
  filmStory,
  filmTally,
  glideView,
  holdFor,
  inScene,
  isOver,
  MAX_BEATS,
  planRatio,
  REEL_START,
  sceneBeds,
  sceneIndex,
  sceneView,
  seekBeat,
  seekTick,
  wideView,
  type Playhead,
} from '../src/game/logic/film';
import { cirugiaIsq, geriatriaCdiff, medicinaSarm, uciKpc } from '../src/scenarios';

interface Case {
  sim: Sim;
  d: Debrief;
}

const cache = new Map<string, Case>();
function played(sc: ScenarioDef, seed: number, strategy: StrategyId): Case {
  const key = `${sc.id}:${seed}:${strategy}`;
  if (!cache.has(key)) {
    const sim = playStrategy(sc, seed, strategy, Infinity, createSim);
    cache.set(key, { sim, d: buildDebrief(sim) });
  }
  return cache.get(key)!;
}

const cases = [
  { sc: uciKpc, seed: 3, strategy: 'nothing' },
  { sc: medicinaSarm, seed: 7, strategy: 'reasonable' },
  { sc: geriatriaCdiff, seed: 1, strategy: 'reasonable' },
  { sc: cirugiaIsq, seed: 7, strategy: 'expert' },
] as const;

describe('la película del brote (lo que se ve)', () => {
  it.each(cases)('$sc.id: cada cama, una persona, y los portadores que de verdad había', (c) => {
    const { sim, d } = played(c.sc, c.seed, c.strategy);
    const ix = filmIndex(d.film.mine);
    for (let t = 0; t < sim.state.tick; t += 7) {
      const beds = filmFrame(ix, t).map((b) => b.bedId);
      expect(new Set(beds).size).toBe(beds.length);
    }
    // El último fotograma coincide con el estado real del final de la partida.
    const pathogen = c.sc.pathogens[0]!.id;
    const real = Object.values(sim.state.patients).filter((p) =>
      ['C', 'I'].includes(p.carriage[pathogen]?.status ?? 'S'),
    ).length;
    const last = filmFrame(ix, sim.state.tick - 1).filter((b) => b.look !== 'clean').length;
    expect(Math.abs(last - real)).toBeLessThanOrEqual(1);
    expect(filmDays(ix)).toHaveLength(Math.ceil(sim.state.tick / 24));
  });

  it.each(cases)('$sc.id: los contagios viajan por donde se puede andar, de su origen a su cama', (c) => {
    const { sim, d } = played(c.sc, c.seed, c.strategy);
    const m = filmMap(sim.map);
    for (const x of [...d.film.mine.carriers, ...(d.film.none?.carriers ?? [])]) {
      const bed = m.layout.bedById.get(x.bedId)!;
      const path = filmPath(m, x);
      expect(filmPath(m, x)).toBe(path); // en caché: el trazo se prepara una vez
      if (path.length === 0) {
        expect(x.route === 'environment' || x.route === 'sink').toBe(true);
        continue;
      }
      expect(path.at(-1)).toEqual({ x: bed.x, y: bed.y });
      if (x.fromBed && x.fromBed !== x.bedId) {
        const from = m.layout.bedById.get(x.fromBed)!;
        expect(path[0]).toEqual({ x: from.x, y: from.y });
      }
      // El camino entre las dos camas no cruza paredes: va por baldosas que se pisan.
      if (x.route === 'hands' || x.route === 'equipment')
        for (let f = 0.12; f < 0.9; f += 0.06) {
          const p = alongPath(path, f)!;
          const near = [p.x - 0.5, p.x, p.x + 0.5].some((px) =>
            [p.y - 0.5, p.y, p.y + 0.5].some((py) => m.layout.walkable[Math.round(py)]?.[Math.round(px)]),
          );
          expect(near, `${x.fromBed} → ${x.bedId} en ${f.toFixed(2)}`).toBe(true);
        }
    }
  });

  it.each(cases)('$sc.id: el guion va en orden, cabe en un rato y no se deja lo importante', (c) => {
    const { d } = played(c.sc, c.seed, c.strategy);
    const ix = filmIndex(d.film.mine);
    const beats = filmStory(ix, d);
    expect(beats[0]!.kind).toBe('start');
    expect(beats.at(-1)!.kind).toBe('end');
    expect(beats.length).toBeLessThanOrEqual(MAX_BEATS + 2);
    beats.forEach((b, i) => i && expect(b.tick).toBeGreaterThanOrEqual(beats[i - 1]!.tick));
    if (ix.caught.length > 0) expect(beats.some((b) => b.kind === 'spread' && b.first)).toBe(true);
    if (d.film.mine.carriers.some((x) => x.knownTick !== null && x.knownTick > x.tick))
      expect(beats.some((b) => b.kind === 'known' && b.first)).toBe(true);
    const end = beats.at(-1)!;
    if (end.kind === 'end') expect(end.caught).toBe(d.result.player.acquired);
  });

  it('acaba pasando lo mismo a cualquier velocidad, y nada retrocede', () => {
    const { d } = played(geriatriaCdiff, 1, 'reasonable');
    const ix = filmIndex(d.film.mine);
    const beats = filmStory(ix, d);
    const scenes = sceneIndex(beats);
    const holds = beats.map(() => 3000);
    const run = (ms: number, speed: number) => {
      let p: Playhead = REEL_START;
      let time = 0;
      let caught = 0;
      const arrived = new Set<object>();
      const paused = beats.map(() => 0);
      while (!isOver(p, beats) && time < 600_000) {
        const next = advanceFilm(p, ms, beats, holds, speed);
        expect(next.tick).toBeGreaterThanOrEqual(p.tick);
        if (inScene(next)) paused[next.beat]! += ms;
        // Un contagio que ya ha llegado no vuelve a salir (al seguir después de su escena, por ejemplo).
        for (const x of ix.caught) {
          const f = cometProgress(x, next, scenes);
          if (arrived.has(x)) expect(f).toBe(1);
          else if (f >= 1 && x.tick <= next.tick) arrived.add(x);
        }
        const tally = filmTally(ix, next, scenes);
        expect(tally.caught).toBeGreaterThanOrEqual(caught);
        caught = tally.caught;
        p = next;
        time += ms;
      }
      return { p, time, caught, paused };
    };
    const slow = run(16, 1);
    const fast = run(16, 2);
    expect(slow.p.tick).toBe(d.film.mine.endTick);
    expect(slow.caught).toBe(ix.caught.length);
    expect(fast.caught).toBe(ix.caught.length);
    expect(slow.time / fast.time).toBeCloseTo(2, 1);
    slow.paused.forEach((t) => expect(t).toBeGreaterThan(2900));
    // Un salto enorme no se pierde por el camino.
    expect(isOver(advanceFilm(REEL_START, 1e7, beats, holds), beats)).toBe(true);
  });

  it('en su escena, el contagio cuenta cuando llega a la cama y no antes', () => {
    const { d } = played(geriatriaCdiff, 1, 'reasonable');
    const ix = filmIndex(d.film.mine);
    const beats = filmStory(ix, d);
    const scenes = sceneIndex(beats);
    const i = beats.findIndex((b) => b.kind === 'spread' && b.first);
    const before = filmTally(ix, seekBeat(i, beats, 0), scenes);
    const after = filmTally(ix, seekBeat(i, beats, COMET_MS), scenes);
    expect(before.caught).toBe(0);
    expect(after).toEqual({ caught: 1, hidden: before.hidden + 1 });
    // Con la barra se va a una hora, no a una escena.
    const at = seekTick(beats[i]!.tick + 1, beats);
    expect(at.beat).toBeGreaterThanOrEqual(i);
    expect(inScene(at)).toBe(false);
    expect(seekTick(-5, beats).beat).toBe(0);
  });

  it('la cámara encuadra las camas de la escena sin salirse del plano', () => {
    for (const c of cases) {
      const { sim, d } = played(c.sc, c.seed, c.strategy);
      const m = filmMap(sim.map);
      for (const ratio of [2.1, 2.75, planRatio(m)]) {
        const wide = wideView(m, ratio);
        expect(wide.w).toBeGreaterThanOrEqual(planRatio(m) * (sim.map.height - 0.7) - 1e-6);
        for (const b of filmStory(filmIndex(d.film.mine), d)) {
          const v = sceneView(m, b, ratio);
          expect(v.w).toBeLessThanOrEqual(wide.w);
          for (const id of sceneBeds(b)) {
            const bed = m.layout.bedById.get(id)!;
            expect(Math.abs(bed.x - v.x), `${id} a lo ancho`).toBeLessThan(v.w / 2);
            expect(Math.abs(bed.y - v.y), `${id} a lo alto`).toBeLessThan(v.w / ratio / 2);
          }
          if (sceneBeds(b).length === 0) expect(v).toEqual(wide);
        }
        // Llega a su sitio y se queda quieta.
        const to = { x: 5, y: 4, w: 12 };
        let v = wide;
        for (let k = 0; k < 200 && v !== to; k++) v = glideView(v, to, 16);
        expect(v).toBe(to);
        expect(glideView(wide, to, Infinity)).toBe(to);
      }
    }
  });

  it('una escena dura lo que se tarda en leerla', () => {
    expect(holdFor(0)).toBe(2600);
    expect(holdFor(85)).toBe(6200);
    expect(holdFor(1000)).toBe(8000);
  });

  it('resume la cadena más larga, el tiempo a ciegas y las vías', () => {
    const { d } = played(geriatriaCdiff, 1, 'nothing');
    const ix = filmIndex(d.film.mine);
    const facts = filmFacts(ix);
    expect(facts.routes.reduce((n, r) => n + r.count, 0)).toBe(ix.caught.length);
    expect(facts.zero!.descendants).toBe(
      Math.max(...d.film.mine.carriers.filter((c) => c.from === null).map((c) => c.descendants)),
    );
    expect(facts.blind!.caught).toBeLessThanOrEqual(ix.caught.length);
    expect(facts.blind!.days).toBeGreaterThan(0);
    expect(facts.spreaders!.share).toBeGreaterThanOrEqual(0.8);
    expect(facts.spreaders!.count).toBeLessThanOrEqual(facts.spreaders!.carriers);
    // Sin contagios no hay nada que contar.
    const quiet = filmFacts(filmIndex({ ...d.film.mine, carriers: [] }));
    expect(quiet).toEqual({ zero: null, blind: null, routes: [], spreaders: null });
    expect(filmReel(played(geriatriaCdiff, 1, 'nothing').sim.state, 'cdiff').carriers.length).toBe(
      d.film.mine.carriers.length,
    );
  });
});
