/**
 * Color del rótulo de cada planta. Los mismos que los tokens `--sign-*` de `styles.css` (un test lo comprueba): aquí
 * están para lo que se dibuja sobre un lienzo, los rótulos del hospital y la imagen para compartir. Puro, sin DOM.
 */
export const WARD_SIGN: Record<string, string> = {
  'uci-kpc': '#3c639c',
  'medicina-sarm': '#2f7358',
  'geriatria-cdiff': '#99591f',
  'cirugia-isq': '#14717a',
};

/** Líneas guía, en el orden en que van por el suelo: UCI, Medicina, Geriatría y Cirugía. */
export const GUIDE = ['#3c639c', '#2f7358', '#ff7f48', '#14717a'] as const;
