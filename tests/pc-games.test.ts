import { describe, expect, it } from 'vitest';
import { Rng } from '../src/engine/rng';
import {
  addBug,
  gramOf,
  gramWave,
  newGram,
  NORMAL,
  stepGram,
  works,
  type Gram,
  type GramControls,
  type GramKind,
  type GramState,
} from '../src/game/logic/gram';
import { addCell, newLysis, settled, stepLysis, type LysisState } from '../src/game/logic/lysis';

const idle: GramControls = { mx: 0, my: 0, to: null, weapon: 'pos', reserve: false };
/** Un vaso sin oleadas: solo lo que se pone. */
function vessel(): GramState {
  const s = newGram(1);
  s.wave = 1;
  s.rest = Infinity;
  return s;
}
const run = (s: GramState, c: GramControls, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) stepGram(s, c, 1 / 60);
};

describe('Tinción de Gram', () => {
  it('cada antibiótico solo mata a las suyas, y ninguno a las resistentes ni a la levadura', () => {
    const cases: [GramKind, boolean, Gram | null][] = [
      ['staph', false, 'pos'],
      ['entero', false, 'pos'],
      ['coli', false, 'neg'],
      ['pseudo', false, 'neg'],
      ['entero', true, null],
      ['kleb', true, null],
      ['yeast', false, null],
    ];
    for (const [kind, resistant, right] of cases)
      for (const weapon of ['pos', 'neg'] as const) {
        const s = vessel();
        expect(works(addBug(s, kind, s.x, 300, resistant), weapon)).toBe(weapon === right);
        run(s, { ...idle, weapon }, 1.2);
        expect(s.bugs.length, `${kind} con ${weapon}`).toBe(weapon === right ? 0 : 1);
      }
  });

  it('la reserva acaba con las multirresistentes, pero no con la levadura', () => {
    const s = vessel();
    addBug(s, 'kleb', 100, 200, true);
    addBug(s, 'entero', 400, 200, true);
    addBug(s, 'yeast', 60, 200);
    const before = s.resistance;
    stepGram(s, { ...idle, reserve: true }, 1 / 60);
    run(s, idle, 1);
    expect(s.bugs.map((b) => b.kind)).toEqual(['yeast']);
    expect(s.reserve).toBe(0);
    expect([s.wasted, s.resistance]).toEqual([0, before]);
  });

  it('gastar la reserva sin necesidad trae más resistentes', () => {
    const s = vessel();
    addBug(s, 'coli', 100, 200);
    const before = s.resistance;
    stepGram(s, { ...idle, reserve: true }, 1 / 60);
    expect(s.wasted).toBe(1);
    expect(s.resistance).toBeGreaterThan(before);
  });

  it('la que se escapa sube la fiebre; la levadura que pasa de largo, no', () => {
    for (const kind of ['coli', 'yeast'] as const) {
      const s = vessel();
      addBug(s, kind, 40, 740);
      run(s, { ...idle, to: [480, 650] }, 2);
      expect(s.temp > NORMAL).toBe(kind === 'coli');
      expect(s.bugs).toHaveLength(0);
    }
  });

  it('el catéter cambia de color y todas las oleadas caben en el vaso', () => {
    const s = vessel();
    const line = addBug(s, 'line', 260, 100);
    const first = gramOf(line);
    line.t += 3.6;
    expect(gramOf(line)).not.toBe(first);
    for (let n = 1; n <= 25; n++) {
      const list = gramWave(n, Rng.from(n, 'x'), 0.3);
      expect(list.length).toBeGreaterThan(0);
      expect(list.some((a) => a.kind === 'line')).toBe(n % 5 === 0);
      for (const a of list) expect(a.x >= 30 && a.x <= 490).toBe(true);
    }
  });
});

/** Una placa con solo lo que se pone. */
function plate(): LysisState {
  const s = newLysis(1);
  s.cells = [];
  s.goal = 1000;
  s.cap = 0;
  return s;
}
const spread = (s: LysisState) => {
  stepLysis(s, [0, 0], 1 / 60);
  for (let i = 0; i < 600 && !settled(s); i++) stepLysis(s, null, 1 / 60);
};
const ring = (s: LysisState, kind: 'coccus' | 'rod', bald = false) => {
  for (let i = 0; i < 8; i++)
    addCell(s, kind, Math.cos((i * Math.PI) / 4) * 60, Math.sin((i * Math.PI) / 4) * 60, bald);
};

describe('Lisis', () => {
  it('la cadena pasa a las vecinas de la misma especie, y solo a ellas', () => {
    for (const [kind, bald, falls] of [
      ['coccus', false, true],
      ['rod', false, false],
      ['coccus', true, false],
    ] as const) {
      const s = plate();
      addCell(s, 'coccus', 0, 0);
      ring(s, kind, bald);
      spread(s);
      if (falls) expect(s.lysed).toBeGreaterThan(4);
      else expect(s.lysed).toBe(1);
    }
  });

  it('un fago contra una sin receptor se pierde', () => {
    const s = plate();
    addCell(s, 'coccus', 0, 0, true);
    const had = s.phages;
    expect(stepLysis(s, [0, 0], 1 / 60).map((b) => b.type)).toEqual(['nope']);
    expect([s.phages, s.lysed]).toEqual([had - 1, 0]);
  });

  it('tocar donde no hay nada no gasta', () => {
    const s = plate();
    const had = s.phages;
    stepLysis(s, [100, 100], 1 / 60);
    expect(s.phages).toBe(had);
  });

  it('se acaba sin fagos ni tiempo, y con la meta se pasa de placa', () => {
    const lost = newLysis(3);
    for (let i = 0; i < 60 * 50; i++) stepLysis(lost, null, 1 / 60);
    expect(lost.over).toBe(true);
    const won = newLysis(3);
    won.goal = 1;
    const c = won.cells[0]!;
    stepLysis(won, [c.x, c.y], 1 / 60);
    for (let i = 0; i < 60 * 20 && won.plate === 1; i++) stepLysis(won, null, 1 / 60);
    expect(won.plate).toBe(2);
    expect(won.phages).toBe(5);
  });
});

it('misma semilla, misma partida', () => {
  const [a, b] = [newGram(9), newGram(9)];
  run(a, { ...idle, mx: 0.3 }, 20);
  run(b, { ...idle, mx: 0.3 }, 20);
  expect(JSON.stringify(a.bugs)).toBe(JSON.stringify(b.bugs));
});
