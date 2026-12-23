import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GUIDE, WARD_SIGN } from '../src/game/logic/wardSigns';
import { colonies } from '../src/ui/shareCard';

const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

describe('identidad: un número y un color por planta', () => {
  it('los colores son los mismos en la interfaz, los rótulos y Godot', () => {
    const css = read('src/styles.css');
    const godot = read('godot/planta.gd');
    for (const [ward, color] of Object.entries(WARD_SIGN)) {
      const token = new RegExp(`data-ward='${ward}'\\]\\s*{\\s*--sign: var\\((--sign-[a-z]+)\\)`).exec(
        css,
      )?.[1];
      expect(css).toContain(`${token}: ${color};`);
      expect(godot).toContain(`"${ward}":"${color.slice(1)}"`);
    }
    expect(godot).toContain(`const GUIDE=[${GUIDE.map((c) => `"${c.slice(1)}"`).join(',')}]`);
  });

  it('en la imagen caben todas las colonias, dentro de la placa y sin taparse', () => {
    for (const count of [0, 1, 2, 13, 62, 200]) {
      const list = colonies(count);
      expect(list).toHaveLength(count);
      list.forEach((a, i) => {
        expect(Math.hypot(a.x, a.y) + a.r).toBeLessThanOrEqual(1);
        for (const b of list.slice(i + 1))
          expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan((a.r + b.r) * 0.9);
      });
    }
  });
});
