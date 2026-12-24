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
import {
  addCell,
  FIELD_W,
  hostsOf,
  LINE_Y,
  newLysis,
  remaining,
  stepLysis,
  type Host,
  type LysisControls,
  type LysisState,
} from '../src/game/logic/lysis';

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

const still: LysisControls = { mx: 0, to: null, host: 'coccus', launch: false };
/** Una placa con solo lo que se pone, y un fago que sube hacia (260, 300). */
function dish(): LysisState {
  const s = newLysis(1);
  s.cells = [];
  addCell(s, 'runner', 40, 40);
  s.held = null;
  s.balls = [{ x: 260, y: 400, vx: 0, vy: -s.speed, lost: 0 }];
  return s;
}
const bounceFor = (s: LysisState, seconds: number, c = still) => {
  const seen: string[] = [];
  for (let i = 0; i < seconds * 60; i++) seen.push(...stepLysis(s, c, 1 / 60).map((b) => b.type));
  return seen;
};

describe('Lisis', () => {
  it('cada fago solo revienta a su especie, y sin receptor no entra ninguno', () => {
    for (const [kind, bald, falls] of [
      ['coccus', false, true],
      ['rod', false, false],
      ['coccus', true, false],
    ] as const) {
      const s = dish();
      addCell(s, kind, 260, 300, { bald });
      const seen = bounceFor(s, 0.5);
      expect(s.cells.length, `${kind} ${bald}`).toBe(falls ? 1 : 2);
      expect(seen.includes('nope')).toBe(!falls);
    }
  });

  it('el cóctel entra en todas, también en las que no tienen receptor', () => {
    const s = dish();
    s.cocktail = 5;
    addCell(s, 'rod', 260, 300);
    addCell(s, 'coccus', 260, 200, { bald: true });
    bounceFor(s, 0.8);
    expect(s.cells).toHaveLength(1);
  });

  it('la cápsula aguanta el primer golpe', () => {
    const s = dish();
    const c = addCell(s, 'coccus', 260, 300, { coat: true });
    expect(bounceFor(s, 0.4)).toContain('strip');
    expect([c.coat, s.cells.length]).toEqual([false, 2]);
  });

  it('las que revientan contagian solo a vecinas de su especie', () => {
    const lysed = (kind: Host) => {
      let n = 0;
      for (let seed = 1; seed <= 20; seed++) {
        const s = { ...dish(), rng: Rng.from(seed, 'x') };
        addCell(s, 'coccus', 260, 300);
        for (let i = 0; i < 6; i++)
          addCell(s, kind, 260 + Math.cos((i * Math.PI) / 3) * 50, 300 + Math.sin((i * Math.PI) / 3) * 50);
        s.balls[0]!.y = 0;
        s.cells[1]!.sick = 0;
        s.cells[1]!.link = 1;
        s.balls = [{ x: 500, y: 600, vx: 0, vy: -1, lost: 0 }];
        n += bounceFor(s, 0.5).filter((b) => b === 'burst').length;
      }
      return n;
    };
    expect(lysed('rod')).toBe(20);
    expect(lysed('coccus')).toBeGreaterThan(35);
  });

  it('se pierde vida si cae el último fago o si la colonia llega a la línea', () => {
    const fall = dish();
    fall.balls[0] = { x: 30, y: 700, vx: 0, vy: 400, lost: 0 };
    expect(bounceFor(fall, 0.4)).toContain('lost');
    expect([fall.lives, fall.held !== null]).toEqual([2, true]);
    const line = dish();
    addCell(line, 'rod', 400, LINE_Y + 1);
    expect(bounceFor(line, 1 / 60)).toContain('lost');
    expect(line.lives).toBe(2);
    line.lives = 1;
    addCell(line, 'rod', 400, LINE_Y + 1);
    expect(bounceFor(line, 1 / 60)).toContain('over');
  });

  it('limpia la placa aunque queden sin receptor, y pasa a la siguiente', () => {
    const s = dish();
    s.cells = [];
    addCell(s, 'coccus', 260, 300);
    addCell(s, 'rod', 60, 60, { bald: true });
    expect(bounceFor(s, 3)).toEqual(expect.arrayContaining(['burst', 'clear', 'plate']));
    expect(s.plate).toBe(2);
    expect(s.lives).toBe(3);
  });

  it('todas las placas se pueden limpiar y caben en el campo', () => {
    const s = newLysis(4);
    for (let n = 2; n <= 22; n++) {
      s.cells = [];
      s.film = null;
      s.held = null;
      bounceFor(s, 2);
      expect(s.plate).toBe(n);
      expect(s.film !== null).toBe(n % 5 === 0);
      expect(remaining(s)).toBeGreaterThan(5);
      for (const c of s.cells) {
        expect(c.x > 15 && c.x < FIELD_W - 15 && c.y < LINE_Y - 100).toBe(true);
        expect(hostsOf(n)).toContain(c.kind);
      }
    }
  });
});

it('misma semilla, misma partida', () => {
  const [a, b] = [newGram(9), newGram(9)];
  run(a, { ...idle, mx: 0.3 }, 20);
  run(b, { ...idle, mx: 0.3 }, 20);
  expect(JSON.stringify(a.bugs)).toBe(JSON.stringify(b.bugs));
});
