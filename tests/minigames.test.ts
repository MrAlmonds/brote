import { describe, expect, it } from 'vitest';
import { createSim, replay } from '../src/engine';
import { cirugiaIsq } from '../src/scenarios';
import { TICKS_PER_WEEK } from '../src/engine/time';
import {
  BIN_OF,
  ROUND_S,
  binBox,
  dropIn,
  newGame,
  step,
  tap,
  verdict,
  type Clean,
  type Trace,
  type Waste,
} from '../src/game/logic/minigames';

const run = (g: Parameters<typeof step>[0], seconds: number, dt = 1 / 30) => {
  for (let i = 0; i < Math.round(seconds / dt); i++) step(g, dt);
};

describe('minijuegos del hospital (reglas)', () => {
  it('duran un minuto y se acaban solos', () => {
    const g = newGame('clean', 7);
    expect(g.left).toBe(ROUND_S);
    run(g, ROUND_S + 1);
    expect(g.over).toBe(true);
    expect(step(g, 1)).toEqual([]);
  });

  it('trazabilidad: retirar la caja del lote positivo suma y la del lote bueno resta', () => {
    const g = newGame('trace', 3) as Trace;
    run(g, 6);
    const bad = g.trays.find((t) => t.lot === g.target && t.x < 1000);
    expect(bad).toBeTruthy();
    tap(g, bad!.x, bad!.y);
    expect(g.hits).toBe(1);
    expect(g.score).toBeGreaterThan(0);
    const good = g.trays.find((t) => t.lot !== g.target && t.taken === null && t.x < 1000);
    expect(good).toBeTruthy();
    const before = g.score;
    tap(g, good!.x, good!.y);
    expect(g.mistakes).toBe(1);
    expect(g.score).toBeLessThan(before);
  });

  it('trazabilidad: la caja del lote positivo que se escapa cuenta como fallo, una sola vez', () => {
    const g = newGame('trace', 5) as Trace;
    run(g, 2);
    g.trays = [{ id: 1, lot: g.target, x: 20, y: 250, taken: null, flash: 0 }];
    run(g, 4);
    expect(g.mistakes).toBe(1);
    const after = g.mistakes;
    run(g, 2);
    expect(g.mistakes).toBe(after);
  });

  it('limpieza: hay que ir de lo limpio a lo sucio, y al acabar la sala viene otra', () => {
    const g = newGame('clean', 11) as Clean;
    const first = g.spots.find((s) => s.order === 0)!;
    const last = g.spots.find((s) => s.order === g.spots.length - 1)!;
    tap(g, last.x, last.y);
    expect(g.mistakes).toBe(1);
    expect(last.done).toBe(false);
    const rooms = g.room;
    for (let i = 0; i < 20 && g.room === rooms; i++) {
      const next = g.spots.find((s) => s.order === g.next && !s.done);
      if (!next) break;
      tap(g, next.x, next.y);
    }
    expect(g.hits).toBeGreaterThan(0);
    expect(g.room).toBe(rooms + 1);
    expect(first).toBeTruthy();
  });

  it('residuos: cada cosa a su contenedor, y el citotóxico no vale como biosanitario', () => {
    const g = newGame('waste', 2) as Waste;
    g.item = 'chemo';
    dropIn(g, 'bio');
    expect(g.mistakes).toBe(1);
    g.item = 'chemo';
    dropIn(g, BIN_OF.chemo);
    expect(g.hits).toBe(1);
    g.item = 'swab';
    const box = binBox('lab');
    tap(g, box.x + box.w / 2, box.y + box.h / 2);
    expect(g.hits).toBe(2);
    expect(g.streak).toBe(2);
  });

  it('residuos: si se acaba el tiempo de la pieza, cuenta como fallo y viene otra', () => {
    const g = newGame('waste', 4) as Waste;
    const item = g.item;
    run(g, 6);
    expect(g.mistakes).toBeGreaterThan(0);
    expect(g.item).not.toBe(item);
  });

  it('el veredicto mira los aciertos, no la puntuación', () => {
    const g = newGame('clean', 1) as Clean;
    expect(verdict(g)).toBe('poor');
    g.hits = 9;
    g.mistakes = 1;
    expect(verdict(g)).toBe('great');
    g.mistakes = 4;
    expect(verdict(g)).toBe('ok');
  });
});

describe('premio de los minijuegos (motor)', () => {
  it('da una hora de PCI y solo una vez por semana de juego', () => {
    const sim = createSim(cirugiaIsq, 3);
    const hours = sim.getView().meters.pciHours;
    sim.dispatch({ type: 'minigameReward', game: 'trace' });
    sim.step();
    expect(sim.getView().meters.pciHours).toBe(hours + 1);
    expect(sim.getView().minigameReward).toBe(false);
    const morale = sim.getView().meters.morale;
    sim.dispatch({ type: 'minigameReward', game: 'clean' });
    sim.step();
    expect(sim.getView().meters.morale).toBe(morale);
    expect(sim.state.stats.minigames).toBe(1);
  });

  it('a la semana siguiente vuelve a haber premio', () => {
    const sim = createSim(cirugiaIsq, 3);
    sim.dispatch({ type: 'minigameReward', game: 'trace' });
    while (sim.state.tick < TICKS_PER_WEEK + 1) sim.step();
    expect(sim.getView().minigameReward).toBe(true);
    const morale = sim.getView().meters.morale;
    sim.dispatch({ type: 'minigameReward', game: 'clean' });
    sim.step();
    expect(sim.getView().meters.morale).toBeGreaterThan(morale);
    expect(sim.state.stats.minigames).toBe(2);
  });

  it('el premio queda en el registro, así que la partida se repite igual', () => {
    const sim = createSim(cirugiaIsq, 9);
    for (let i = 0; i < 40; i++) {
      if (i === 10) sim.dispatch({ type: 'minigameReward', game: 'waste' });
      sim.step();
    }
    const again = replay(cirugiaIsq, 9, sim.state.actionLog, sim.state.tick);
    expect(again.hash()).toBe(sim.hash());
  });
});
