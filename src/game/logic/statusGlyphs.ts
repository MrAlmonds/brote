// Símbolo y color de cada estado conocido, compartidos por la vista 3D (canvas) y la interfaz (SVG):
// lo que se ve sobre la cama es exactamente lo que explica la leyenda. Puro: solo datos.

export type StatusKind =
  | 'unknown'
  | 'negative'
  | 'colonized'
  | 'infected'
  | 'pending'
  | 'missed'
  | 'closed'
  | 'empty'
  | 'cart'
  /** Hay algo que decidir en esta cama. */
  | 'act'
  /** Persona del turno a la que se está acompañando. */
  | 'watched';

export interface StatusGlyph {
  /** Trazo SVG en una caja de 24 × 24 (extremos redondeados). */
  d: string;
  width: number;
  /** Color de fondo; el símbolo va en blanco (contraste ≥ 4:1) salvo en `cart`. */
  color: string;
  ink?: string;
}

const CROSS = 'M8 8l8 8M16 8l-8 8';

export const STATUS_GLYPHS: Record<StatusKind, StatusGlyph> = {
  unknown: {
    d: 'M8.3 9.4a3.8 3.8 0 1 1 5.6 3.3c-1.3.7-1.9 1.3-1.9 2.6M12 18.9v.01',
    width: 3,
    color: '#686c85',
  },
  negative: { d: 'M6.6 12.6l3.8 3.8 7.2-8.4', width: 3.2, color: '#1f8a5f' },
  colonized: { d: 'M8.6 8.8v.01M15.9 9.9v.01M11.2 16v.01', width: 5.4, color: '#d9541e' },
  infected: { d: 'M12 6v7.2M12 18v.01', width: 3.8, color: '#bf3a3a' },
  pending: {
    d: 'M9.4 5.6v9.6a2.6 2.6 0 0 0 5.2 0V5.6M7.8 5.6h8.4M9.6 12.2h4.8',
    width: 2.3,
    color: '#4a69c4',
  },
  missed: { d: CROSS, width: 3.2, color: '#bf3a3a' },
  closed: { d: CROSS, width: 3.2, color: '#57536f' },
  empty: { d: 'M7.5 12h9', width: 3.2, color: '#8e8aa8' },
  cart: { d: 'M7 7.5h10v9H7zM7 12h10', width: 2.4, color: '#f5b941', ink: '#2e2b45' },
  act: {
    d: 'M7 15.6h10l-1.6-2.4v-2.8a3.4 3.4 0 0 0-6.8 0v2.8zM12 5.4v.8M10.9 18.6h2.2',
    width: 2.4,
    color: '#f5b941',
    ink: '#2e2b45',
  },
  watched: {
    d: 'M12 5.6s4.6 4.8 4.6 8a4.6 4.6 0 0 1-9.2 0c0-3.2 4.6-8 4.6-8zM10.2 13.9a1.9 1.9 0 0 0 1.8 1.9',
    width: 2.3,
    color: '#1b7a72',
  },
};

/** Colores de la visión de investigador, compartidos por la planta y su leyenda. */
export const DETECTIVE_COLORS = {
  contact: '#7fd4ff',
  clone: '#ffd565',
  route: '#f4a7f0',
  positive: '#ff6a3c',
} as const;
