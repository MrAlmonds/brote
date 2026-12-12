// Luz del día a partir de la hora de juego. Puro.

export interface Daylight {
  /** 0 = noche cerrada, 1 = pleno día. */
  day: number;
  /** 0–1: luz cálida del amanecer y el atardecer. */
  warm: number;
  /** Recorrido del sol, de −1 (mañana) a 1 (tarde). */
  sweep: number;
}

const ramp = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Luz de referencia: media mañana. Es la que se usa con el ciclo desactivado. */
export const NOON: Daylight = { day: 1, warm: 0, sweep: 0 };

/**
 * A ×1 un día dura 10 s. A más velocidad el ciclo sería un parpadeo, así que se atenúa: a ×2 la noche
 * es más clara y a ×4 la luz se queda fija.
 */
const AMPLITUDE: Record<number, number> = { 1: 1, 2: 0.55, 4: 0 };

export function daylight(hour: number, speed = 1): Daylight {
  const k = AMPLITUDE[speed] ?? 1;
  const h = ((hour % 24) + 24) % 24;
  const day = ramp(4.5, 9, h) * (1 - ramp(17.5, 22.5, h));
  const warm = Math.max(0, 1 - Math.abs(h - 7) / 2.6, 1 - Math.abs(h - 19.5) / 2.8);
  const sweep = Math.min(1, Math.max(-1, (h - 13) / 8));
  return { day: 1 - (1 - day) * k, warm: warm * k, sweep: sweep * k };
}
