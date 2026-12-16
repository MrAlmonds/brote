// Partitura original de la música de fondo: un vals lento en sol mayor, de aire pastoral, con forma
// A–A'–B–A'' (32 compases de 3/4, unos 75 s). Solo datos; los instrumentos están en music.ts.

export const BEATS_PER_BAR = 3;

/** Notas como [nombre, duración en negras]; «-» es silencio. */
export type Phrase = readonly (readonly [string, number])[];

export interface Bar {
  chord: keyof typeof CHORDS;
  lead: 'flute' | 'reed';
  melody: Phrase;
}

/** Bajo y tres notas del acorde (en posición cerrada, para arpa y cuerdas). */
export const CHORDS = {
  G: ['G2', 'G3', 'B3', 'D4'],
  Em: ['E2', 'G3', 'B3', 'E4'],
  C: ['C3', 'G3', 'C4', 'E4'],
  D: ['D3', 'F#3', 'A3', 'D4'],
  Bm: ['B2', 'F#3', 'B3', 'D4'],
  Am: ['A2', 'A3', 'C4', 'E4'],
} as const;

const flute = (chord: Bar['chord'], ...melody: Phrase): Bar => ({ chord, lead: 'flute', melody });
const reed = (chord: Bar['chord'], ...melody: Phrase): Bar => ({ chord, lead: 'reed', melody });

const OPENING: readonly Bar[] = [
  flute('G', ['D5', 1], ['G5', 1.5], ['A5', 0.5]),
  flute('Em', ['B5', 2], ['G5', 1]),
  flute('C', ['E5', 1], ['G5', 1], ['C6', 1]),
  flute('D', ['A5', 2.5], ['-', 0.5]),
];

export const SCORE: readonly Bar[] = [
  // A
  ...OPENING,
  flute('G', ['B5', 1], ['A5', 0.5], ['G5', 0.5], ['D5', 1]),
  flute('Bm', ['F#5', 2], ['D5', 1]),
  flute('C', ['E5', 1.5], ['F#5', 0.5], ['G5', 1]),
  flute('D', ['A5', 3]),
  // A'
  flute('G', ['D5', 1], ['G5', 1.5], ['A5', 0.5]),
  flute('Em', ['B5', 1], ['D6', 1], ['B5', 1]),
  flute('C', ['C6', 1.5], ['B5', 0.5], ['G5', 1]),
  flute('D', ['A5', 2], ['-', 1]),
  flute('Em', ['G5', 1], ['F#5', 0.5], ['E5', 0.5], ['B5', 1]),
  flute('C', ['G5', 2], ['E5', 1]),
  flute('D', ['F#5', 1], ['E5', 1], ['F#5', 1]),
  flute('G', ['G5', 3]),
  // B: responde el caramillo, más grave.
  reed('Em', ['B4', 2], ['E5', 1]),
  reed('C', ['G5', 1.5], ['E5', 0.5], ['C5', 1]),
  reed('G', ['D5', 2], ['B4', 1]),
  reed('D', ['A4', 3]),
  reed('Am', ['C5', 1], ['E5', 1], ['A5', 1]),
  reed('Em', ['G5', 2], ['E5', 1]),
  reed('C', ['E5', 1], ['D5', 1], ['C5', 1]),
  reed('D', ['D5', 2], ['-', 1]),
  // A''
  ...OPENING,
  flute('G', ['B5', 1], ['D6', 1], ['B5', 1]),
  flute('C', ['C6', 1], ['G5', 1], ['E5', 1]),
  flute('D', ['F#5', 1.5], ['E5', 0.5], ['F#5', 1]),
  flute('G', ['G5', 2], ['-', 1]),
];

const SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Frecuencia en Hz de una nota como «F#5» (afinación A4 = 440 Hz). */
export function frequency(name: string): number {
  const m = /^([A-G])(#?)(\d)$/.exec(name);
  if (!m) throw new Error(`Bad note: ${name}`);
  const midi = 12 * (Number(m[3]) + 1) + (SEMITONES[m[1]!] ?? 0) + (m[2] ? 1 : 0);
  return 440 * 2 ** ((midi - 69) / 12);
}
