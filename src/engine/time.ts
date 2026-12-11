// Tiempo de simulación: 1 tick = 1 hora de juego.

export const TICKS_PER_DAY = 24;
export const DAYS_PER_WEEK = 7;
export const TICKS_PER_WEEK = TICKS_PER_DAY * DAYS_PER_WEEK;

/** Día de juego (empieza en 0). */
export const dayOf = (tick: number): number => Math.floor(tick / TICKS_PER_DAY);
/** Hora del día (0–23). */
export const hourOf = (tick: number): number => ((tick % TICKS_PER_DAY) + TICKS_PER_DAY) % TICKS_PER_DAY;
/** Semana de juego (empieza en 0). */
export const weekOf = (tick: number): number => Math.floor(tick / TICKS_PER_WEEK);
export const daysToTicks = (days: number): number => Math.round(days * TICKS_PER_DAY);
