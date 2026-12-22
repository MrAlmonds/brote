// Del mando en pantalla a la velocidad al andar: suave cerca del centro y sin llegar a correr en el borde.

/** Un roce no mueve. */
const DEAD = 0.15;
/** Parte de la velocidad del teclado que se alcanza con el mando a tope. */
const TOP = 0.75;

/** `x` e `y`, posición del dedo entre −1 y 1. */
export function stickToWalk(x: number, y: number): { x: number; y: number } {
  const len = Math.hypot(x, y);
  if (len <= DEAD) return { x: 0, y: 0 };
  const speed = TOP * ((Math.min(1, len) - DEAD) / (1 - DEAD)) ** 1.6;
  return { x: (x / len) * speed, y: (y / len) * speed };
}
