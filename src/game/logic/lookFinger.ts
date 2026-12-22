// Qué dedo mueve la vista a pie. Con el pulgar izquierdo en el mando y el derecho mirando, cada uno va a lo suyo:
// manda el primero que se posa en el lienzo y los demás se ignoran hasta que se levanta.

/** Cuánto se gira (radianes) al pasar el dedo por todo el lado corto de la pantalla. */
const SWIPE = 1.9;
/** De arriba abajo hace falta más dedo: se inclina menos la cabeza de lo que se gira. */
const TILT = 0.75;
/** Hasta aquí (parte del lado corto) es un toque; pasado, es mirar. */
const TAP = 0.018;

export class LookFinger {
  private id: number | null = null;
  private start = { x: 0, y: 0 };
  private last = { x: 0, y: 0 };
  private looking = false;
  private turn = 0;
  private tilt = 0;

  down(id: number, x: number, y: number): void {
    if (this.id !== null) return;
    this.id = id;
    this.start = this.last = { x, y };
    this.looking = false;
  }

  /** `short`: lado corto de la pantalla, en las mismas unidades que `x` e `y`. */
  move(id: number, x: number, y: number, short: number): void {
    if (id !== this.id || short <= 0) return;
    if (!this.looking && Math.hypot(x - this.start.x, y - this.start.y) > short * TAP) {
      // Se empieza a contar desde aquí, para que la vista no dé un salto al arrancar.
      this.looking = true;
      this.last = { x, y };
    }
    if (!this.looking) return;
    this.turn += ((x - this.last.x) / short) * SWIPE;
    this.tilt += ((y - this.last.y) / short) * SWIPE * TILT;
    this.last = { x, y };
  }

  up(id: number): void {
    if (id === this.id) this.id = null;
  }

  /** Lo girado desde la última vez, o null si nada. */
  take(): { turn: number; tilt: number } | null {
    if (!this.turn && !this.tilt) return null;
    const out = { turn: this.turn, tilt: this.tilt };
    this.turn = this.tilt = 0;
    return out;
  }

  reset(): void {
    this.id = null;
    this.turn = this.tilt = 0;
  }
}
