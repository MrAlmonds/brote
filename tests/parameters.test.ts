import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { extractParams, renderParameters } from '../tools/parameters';

describe('PARAMETERS.md', () => {
  it('está al día con el código (regenerar con npx tsx tools/parameters.ts)', () => {
    expect(readFileSync('PARAMETERS.md', 'utf8')).toBe(renderParameters());
  });

  it('ningún parámetro epidemiológico queda sin fuente ni REF_TODO', () => {
    const files = [
      ...['pathogen-kpc', 'staffing', 'surveillance', 'index', 'rules'].map((f) => `uci-kpc/${f}`),
      ...['pathogen-mrsa', 'staffing', 'surveillance', 'index', 'rules'].map((f) => `medicina-sarm/${f}`),
      ...['pathogen-staph', 'staffing', 'surveillance', 'index', 'rules'].map((f) => `cirugia-isq/${f}`),
      ...['pathogen-cdiff', 'staffing', 'surveillance', 'index', 'rules'].map((f) => `geriatria-cdiff/${f}`),
    ];
    for (const f of files) {
      const rows = extractParams(readFileSync(`src/scenarios/${f}.ts`, 'utf8'));
      expect(rows.length, f).toBeGreaterThan(0);
      expect(
        rows.filter((r) => r.kind === 'sin anotar').map((r) => r.path),
        f,
      ).toEqual([]);
    }
  });

  it('sigue el anidamiento y lee valores negativos', () => {
    const rows = extractParams(
      'export const x = {\n  a: {\n    b: 1, // REF_TODO: valor orientativo, verificar (algo)\n  },\n  c: -1, // diseño de juego\n};\n',
    );
    expect(rows).toEqual([
      { path: 'x.a.b', value: '1', kind: 'REF_TODO', note: 'algo' },
      { path: 'x.c', value: '-1', kind: 'diseño', note: 'diseño de juego' },
    ]);
  });
});
