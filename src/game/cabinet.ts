// Lo que tiene que saber hacer un juego del ordenador para que `ui/Cabinet.tsx` lo ponga en pantalla.

/** Los sonidos que puede pedir: los sintetiza `app/arcade.ts`. */
export type Cue =
  | 'shot'
  | 'hit'
  | 'pop'
  | 'boom'
  | 'nope'
  | 'infect'
  | 'surge'
  | 'hurt'
  | 'gain'
  | 'swap'
  | 'strip'
  | 'stage'
  | 'over'
  | { chain: number };

/** Lo que se lee por encima del lienzo. */
export interface Reading {
  score: number;
  stage: number;
  mult: number;
  /** El medidor: cuánto está lleno, de 0 a 1, y lo que dice. */
  gauge: { share: number; danger: boolean; params: Record<string, string | number> };
  /** Dosis o fagos que quedan. */
  ammo: number;
  /** El arma elegida, si hay varias. */
  weapon: string;
  /** Los botones que tocan ahora, si no son siempre los mismos. */
  tools?: readonly string[];
}
export interface Frame {
  cues: Cue[];
  /** Clave del consejo que toca enseñar. */
  tip: string | null;
  over: boolean;
}
export interface Cabinet {
  resize(): void;
  reset(seed: number): void;
  /** Suelta todo lo que estuviera pulsado. */
  release(): void;
  /** `true` si la tecla es del juego. */
  key(key: string, down: boolean, repeat: boolean): boolean;
  pointer(type: 'down' | 'move' | 'up', x: number, y: number, touch: boolean): void;
  use(tool: string): void;
  frame(dt: number, playing: boolean): Frame;
  read(): Reading;
  /** Lo que se aprende al acabar, y las cifras que lleva el texto. */
  lesson(): string;
  facts(): Record<string, string | number>;
}
export type MakeCabinet = (
  canvas: HTMLCanvasElement,
  calm: boolean,
  number: (n: number, digits?: number) => string,
) => Cabinet;

/** Ajusta el lienzo a su hueco; devuelve ancho y alto en píxeles de la página. */
export function fit(canvas: HTMLCanvasElement, c: CanvasRenderingContext2D): [number, number] {
  const box = canvas.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(box.width * dpr);
  canvas.height = Math.round(box.height * dpr);
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  return [box.width, box.height];
}
