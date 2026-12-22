// Reloj de juego en tiempo real: convierte el tiempo real en ticks del motor (1 tick = 1 hora).
// SPEC §2: a ×1 un día dura unos 48 s reales (2 s por hora de juego); a ×2, 12 s, y a ×4, 6 s. La animación interpola entre ticks; el motor no ve el reloj.

export const SPEEDS = [1, 2, 4] as const;
export type Speed = (typeof SPEEDS)[number];

/** Milisegundos reales por tick a ritmo 1. Solo cambia el ritmo de la vista: el motor no ve el reloj. */
export const MS_PER_TICK = 1_000;

/** Ritmo de cada velocidad. ×1 va a la mitad, para que dé tiempo a mirar y decidir; ×2 y ×4 son para avanzar. */
export const PACE: Record<Speed, number> = { 1: 0.5, 2: 2, 4: 4 };

/** Como máximo se avanzan tantos ticks por fotograma (si la pestaña estuvo en segundo plano, no se recupera todo). */
const MAX_TICKS_PER_FRAME = 4;

export class GameClock {
  paused = false;
  speed: Speed = 1;
  private acc = 0;
  private last: number | null = null;
  private raf = 0;

  constructor(
    private readonly onTick: () => boolean,
    private readonly onChange: () => void = () => {},
  ) {}

  start(): void {
    const loop = (now: number) => {
      this.frame(now);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop(): void {
    cancelAnimationFrame(this.raf);
  }

  /** Avance de un fotograma (expuesto para tests). `onTick` devuelve false si la partida ya no avanza. */
  frame(now: number): void {
    const dt = this.last === null ? 0 : Math.min(now - this.last, 250);
    this.last = now;
    if (this.paused) return;
    this.acc += dt * PACE[this.speed];
    let n = 0;
    // onTick puede pausar el reloj (p. ej. al abrirse un aviso): se para en ese mismo tick.
    while (!this.paused && this.acc >= MS_PER_TICK && n < MAX_TICKS_PER_FRAME) {
      this.acc -= MS_PER_TICK;
      n++;
      if (!this.onTick()) {
        this.paused = true;
        this.acc = 0;
        this.onChange();
        return;
      }
    }
    if (n === MAX_TICKS_PER_FRAME || this.paused) this.acc = 0;
  }

  /** Una hora más aunque esté parado: comprobar algo a pie de cama lleva su rato. */
  advance(): void {
    this.acc = 0;
    if (!this.onTick()) this.paused = true;
    this.onChange();
  }

  togglePause(): void {
    this.paused = !this.paused;
    this.onChange();
  }

  setSpeed(s: Speed): void {
    this.speed = s;
    this.onChange();
  }

  /** Fracción de la hora en curso (0–1), para interpolar animaciones. */
  get fraction(): number {
    return Math.min(1, this.acc / MS_PER_TICK);
  }
}
