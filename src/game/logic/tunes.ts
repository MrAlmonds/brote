// Las canciones de los minijuegos: melodías propias, escritas aquí nota a nota. Datos y solfeo puros; las toca
// `app/chiptune.ts` con osciladores, sin ficheros de audio.

export type TuneId = 'zone' | 'gram' | 'lysis' | 'mini';
/** Un patrón de compás: 16 semicorcheas, una letra por cada una. */
interface Groove {
  /** Bajo: 0 fundamental, 5 quinta, 8 octava, punto silencio. */
  bass: string;
  kick: string;
  snare: string;
  hat: string;
}
export interface Tune {
  bpm: number;
  /** Cuánto se retrasan las semicorcheas pares (0 recto, 0,3 con mucho balanceo). */
  swing: number;
  /** Un acorde por compás. */
  chords: readonly string[];
  /** Un compás de melodía por acorde: «nota:semicorcheas», y «-» es silencio. */
  lead: readonly string[];
  /** Qué ritmo lleva cada compás. */
  grooves: readonly Groove[];
  plan: readonly number[];
}
export interface Note {
  /** En semicorcheas desde el principio. */
  at: number;
  len: number;
  midi: number;
}
export const STEPS = 16;

const STEP: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function midiOf(name: string): number {
  const m = /^([A-G])([#b]?)(\d)$/.exec(name);
  if (!m) throw new Error(`Nota desconocida: ${name}`);
  return 12 * (Number(m[3]) + 1) + STEP[m[1]!]! + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
export const hertz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** Fundamental (en la segunda octava) y notas del acorde. */
export function chordOf(name: string): { root: number; notes: readonly number[] } {
  const m = /^([A-G][#b]?)(m7|m|7|)$/.exec(name);
  if (!m) throw new Error(`Acorde desconocido: ${name}`);
  const root = midiOf(`${m[1]}2`);
  const third = m[2]!.startsWith('m') ? 3 : 4;
  return { root, notes: [0, third, 7, m[2]!.endsWith('7') ? 10 : 12].map((n) => root + 24 + n) };
}
export function leadOf(tune: Tune): Note[] {
  const out: Note[] = [];
  tune.lead.forEach((bar, i) => {
    let at = i * STEPS;
    for (const token of bar.split(' ')) {
      const [name, len] = token.split(':') as [string, string];
      if (name !== '-') out.push({ at, len: Number(len), midi: midiOf(name) });
      at += Number(len);
    }
  });
  return out;
}

export const TUNES: Record<TuneId, Tune> = {
  // «Placa llena»: la menor, deprisa y sin respiro.
  zone: {
    bpm: 152,
    swing: 0,
    chords: ['Am', 'Am', 'F', 'G', 'Am', 'Am', 'F', 'E', 'Dm', 'Dm', 'Am', 'Am', 'F', 'G', 'E', 'E'],
    lead: [
      'A4:2 -:1 A4:1 C5:2 E5:2 D5:2 C5:2 E5:4',
      'A4:2 -:1 A4:1 C5:2 E5:2 G5:2 E5:2 D5:4',
      'C5:2 -:1 C5:1 F5:2 A5:2 G5:2 F5:2 C5:4',
      'D5:2 G5:2 B5:2 A5:2 G5:4 D5:4',
      'A4:2 -:1 A4:1 C5:2 E5:2 D5:2 C5:2 E5:4',
      'A5:3 G5:3 E5:2 C5:2 D5:2 E5:4',
      'F5:3 E5:3 C5:2 A4:2 C5:2 F5:4',
      'E5:2 G#5:2 B5:2 G#5:2 E5:6 -:2',
      'F5:6 E5:2 D5:4 A4:4',
      'D5:2 E5:2 F5:2 G5:2 A5:6 -:2',
      'E5:6 D5:2 C5:4 A4:4',
      'C5:2 D5:2 E5:2 C5:2 A5:6 -:2',
      'A5:2 F5:2 C5:2 F5:2 A5:2 F5:2 C6:4',
      'B5:2 G5:2 D5:2 G5:2 B5:2 G5:2 D6:4',
      'E6:4 B5:4 G#5:4 E5:4',
      'E5:1 F5:1 E5:1 D5:1 E5:2 G#5:2 B5:2 G#5:2 E5:2 -:2',
    ],
    grooves: [
      {
        bass: '0.0.8.0.0.0.8.5.',
        kick: 'x...x...x...x...',
        snare: '....x.......x...',
        hat: '..x...x...x...x.',
      },
      {
        bass: '00.08.0.00.05.8.',
        kick: 'x..x..x.x..x..x.',
        snare: '....x.......x..x',
        hat: 'x.x.x.x.x.x.x.x.',
      },
    ],
    plan: [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 0, 0, 1, 1],
  },
  // «A contracorriente»: re menor, galope de matamarcianos.
  gram: {
    bpm: 140,
    swing: 0,
    chords: ['Dm', 'Dm', 'Bb', 'C', 'Dm', 'Dm', 'Bb', 'A', 'Gm', 'Gm', 'Dm', 'Dm', 'Bb', 'C', 'A', 'A7'],
    lead: [
      'D5:6 F5:2 A5:6 G5:2',
      'F5:4 E5:4 D5:4 A4:4',
      'Bb4:6 D5:2 F5:6 G5:2',
      'E5:4 G5:4 C6:6 -:2',
      'D6:6 C6:2 A5:4 F5:4',
      'G5:3 F5:3 E5:2 D5:6 -:2',
      'F5:3 G5:3 F5:2 D5:4 Bb4:4',
      'A4:2 C#5:2 E5:2 G5:2 E5:4 C#5:4',
      'G5:2 -:2 G5:2 Bb5:2 A5:2 G5:2 D5:4',
      'G5:2 -:2 G5:2 Bb5:2 D6:6 -:2',
      'F5:2 -:2 F5:2 A5:2 G5:2 F5:2 D5:4',
      'A5:2 -:2 A5:2 D6:2 A5:6 -:2',
      'Bb5:4 F5:4 D5:4 F5:4',
      'C6:4 G5:4 E5:4 G5:4',
      'A5:2 C#6:2 E6:2 C#6:2 A5:2 E5:2 C#5:4',
      'E5:2 F5:2 G5:2 A5:2 Bb5:2 A5:2 G5:2 E5:2',
    ],
    grooves: [
      {
        bass: '0.00.00.00.08.8.',
        kick: 'x.......x.x.....',
        snare: '....x.......x...',
        hat: 'x.xxx.xxx.xxx.xx',
      },
      {
        bass: '0.88.088.0.88.55',
        kick: 'x..x..x.x..x....',
        snare: '....x.......x.xx',
        hat: 'x.xxx.xxx.xxx.xx',
      },
    ],
    plan: [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 0, 0, 1, 1],
  },
  // «Reacción en cadena»: do mayor, saltarina como la pala.
  lysis: {
    bpm: 132,
    swing: 0.12,
    chords: ['C', 'Am', 'F', 'G', 'C', 'Am', 'F', 'G', 'Em', 'Am', 'F', 'C', 'Dm', 'Em', 'F', 'G7'],
    lead: [
      'G4:2 C5:2 E5:2 G5:2 -:2 E5:2 C5:2 -:2',
      'A4:2 C5:2 E5:2 A5:2 -:2 E5:2 C5:2 -:2',
      'F5:2 A5:2 C6:2 A5:2 F5:2 E5:2 D5:2 C5:2',
      'D5:2 -:2 G5:2 -:2 B5:4 G5:4',
      'G4:2 C5:2 E5:2 G5:2 -:2 C6:2 G5:2 -:2',
      'E5:2 A5:2 C6:2 A5:2 -:2 G5:2 E5:2 -:2',
      'F5:2 -:1 F5:1 A5:2 G5:2 F5:2 D5:2 E5:2 F5:2',
      'G5:2 A5:2 B5:2 D6:2 C6:6 -:2',
      'B5:4 G5:2 E5:4 G5:2 B5:4',
      'C6:4 A5:2 E5:4 A5:2 C6:4',
      'A5:4 F5:2 C5:4 F5:2 A5:4',
      'G5:2 E5:2 C5:2 E5:2 G5:6 -:2',
      'F5:2 A5:2 D5:2 F5:2 A4:2 D5:2 F5:4',
      'G5:2 B5:2 E5:2 G5:2 B4:2 E5:2 G5:4',
      'A5:2 C6:2 F5:2 A5:2 C5:2 F5:2 A5:4',
      'B5:2 -:2 B5:2 -:2 D6:2 B5:2 G5:2 F5:2',
    ],
    grooves: [
      {
        bass: '0...8..0..5.8...',
        kick: 'x.......x..x....',
        snare: '....x.......x...',
        hat: 'x.x.x.x.x.x.x.x.',
      },
      {
        bass: '0.8.0.8.0.8.5.8.',
        kick: 'x...x...x...x...',
        snare: '....x..x....x...',
        hat: '..x...x...x...xx',
      },
    ],
    plan: [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 0, 0, 1, 1],
  },
  // «Turno de tarde»: sol mayor, con balanceo; para el escritorio y los minijuegos de la planta.
  mini: {
    bpm: 112,
    swing: 0.28,
    chords: ['G', 'Em', 'C', 'D7', 'G', 'Em', 'Am', 'D7', 'C', 'D', 'Bm', 'Em', 'C', 'D', 'G', 'D7'],
    lead: [
      'B4:3 D5:1 G5:4 -:2 E5:2 D5:4',
      'B4:3 D5:1 E5:4 -:2 G5:2 E5:4',
      'C5:3 E5:1 G5:4 A5:2 G5:2 E5:4',
      'F#5:3 E5:1 D5:4 -:4 A4:2 C5:2',
      'B4:3 D5:1 G5:4 -:2 B5:2 A5:4',
      'G5:3 E5:1 B4:4 -:2 D5:2 E5:4',
      'C5:2 E5:2 A5:4 G5:2 E5:2 C5:4',
      'D5:2 F#5:2 A5:2 C6:2 A5:4 -:4',
      'G5:2 -:2 E5:2 G5:4 -:2 C6:4',
      'A5:2 -:2 F#5:2 A5:4 -:2 D6:4',
      'B5:3 A5:1 F#5:4 D5:4 F#5:4',
      'G5:3 F#5:1 E5:4 B4:4 -:4',
      'E5:2 G5:2 C6:2 G5:2 E5:4 C5:4',
      'F#5:2 A5:2 D6:2 A5:2 F#5:4 D5:4',
      'G5:3 A5:1 B5:4 G5:4 D5:4',
      'C5:2 D5:2 F#5:2 A5:2 G5:2 F#5:2 D5:4',
    ],
    grooves: [
      {
        bass: '0..0..5.0...8.5.',
        kick: 'x.....x.x.......',
        snare: '....x.......x...',
        hat: 'x.x.x.x.x.x.x.xx',
      },
      {
        bass: '0.0.5.5.8.8.5.0.',
        kick: 'x...x...x...x...',
        snare: '....x.......x..x',
        hat: 'x.xxx.x.x.xxx.x.',
      },
    ],
    plan: [0, 0, 0, 1, 0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 0, 1],
  },
};
