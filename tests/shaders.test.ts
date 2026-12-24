import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { packShaders, sourceKey, unpackSource, type ShaderPack } from '../src/game/godot/shaderPack';
import { engineMark } from '../tools/pwa';

describe('sombreados preparados', () => {
  it('empaquetar y desempaquetar devuelve el mismo código', () => {
    const body = Array.from({ length: 300 }, (_, i) => `  float v${i % 90} = ${i % 7}.0;`).join('\n');
    const programs = ['#define A', '#define B', ''].map((head, i) => ({
      vertex: `${head}\n${body}\n`,
      fragment: `${body}\n\n${head}`,
      desktop: 0 as const,
      mobile: i ? (1 as const) : (-1 as const),
    }));
    const pack = packShaders('x', programs);
    pack.programs.forEach(([v, f, desktop, mobile], i) => {
      expect(unpackSource(pack, v)).toBe(programs[i]!.vertex);
      expect(unpackSource(pack, f)).toBe(programs[i]!.fragment);
      expect([desktop, mobile]).toEqual([programs[i]!.desktop, programs[i]!.mobile]);
    });
  });

  describe('public/godot/index.shaders.json', () => {
    const pack = JSON.parse(readFileSync('public/godot/index.shaders.json', 'utf8')) as ShaderPack;

    it('está grabado con el motor y los datos publicados (si no: npm run shaders)', () => {
      expect(pack.made).toBe(engineMark());
    });

    it('cada código coincide con su huella', () => {
      expect(pack.programs.length).toBeGreaterThan(100);
      expect(new Set(pack.keys).size).toBe(pack.keys.length);
      pack.keys.forEach((key, i) => expect(sourceKey(unpackSource(pack, i))).toBe(key));
    });
  });
});
