import { describe, expect, it } from 'vitest';
import {
  classBoard,
  decodeChallenge,
  decodeResult,
  encodeChallenge,
  encodeResult,
} from '../src/app/challenge';

const known = ['uci-kpc', 'medicina-sarm'];
const r = (seed: number, score: number) => ({
  scenarioId: 'medicina-sarm',
  seed,
  stars: 2,
  score,
  acquired: 4,
  infections: 2,
  deaths: 0,
});

describe('modo docente', () => {
  it('el código de reto da la vuelta completa', () => {
    for (const seed of [0, 1, 20260101, 0xffffffff]) {
      const code = encodeChallenge({ scenarioId: 'uci-kpc', seed });
      expect(decodeChallenge(code, known)).toEqual({ scenarioId: 'uci-kpc', seed });
    }
  });
  it('rechaza códigos manipulados, de otro escenario o mal formados', () => {
    const code = encodeChallenge({ scenarioId: 'uci-kpc', seed: 77 });
    expect(decodeChallenge(code.replace(':uci-kpc:', ':medicina-sarm:'), known)).toBeNull();
    expect(decodeChallenge(code.slice(0, -1) + (code.endsWith('0') ? '1' : '0'), known)).toBeNull();
    expect(decodeChallenge('hola', known)).toBeNull();
    expect(decodeChallenge(code, ['cirugia-isq'])).toBeNull();
  });
  it('el código de resultado da la vuelta y detecta cambios de nota', () => {
    const code = encodeResult(r(5, 812.4));
    expect(decodeResult(code, known)).toEqual({ ...r(5, 812) });
    expect(decodeResult(code.replace(':2.812', ':3.812'), known)).toBeNull();
  });
  it('la tabla de la clase ordena, promedia y descarta lo ajeno', () => {
    const a = encodeResult(r(9, 500));
    const b = encodeResult(r(9, 900));
    const other = encodeResult(r(10, 700));
    const board = classBoard(`${a}\n${b}\n${b}\n${other}\nbasura`, known);
    expect(board.results.map((x) => x.score)).toEqual([900, 500]);
    expect(board.rejected).toBe(2);
    expect(board.mean?.score).toBe(700);
    expect(classBoard('', known).mean).toBeNull();
  });
});
