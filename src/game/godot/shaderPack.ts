// Formato de `public/godot/index.shaders.json`: el código de los sombreados que Godot compila en la web. Son unos
// 20 MB de texto casi todo repetido; con cada línea una sola vez, quedan en unas decenas de KB. Puro.

export interface ShaderPack {
  /** Huella del motor y de los datos con los que se grabó (ver tools/sombreados.ts). */
  made: string;
  lines: string[];
  /** Trozos de código que se repiten, por tramos de líneas seguidas: [primera, cuántas, primera, cuántas…]. */
  chunks: number[][];
  /** Cada código, por trozos. */
  sources: number[][];
  /** Huella de cada código (`sourceKey`). */
  keys: string[];
  /** En el orden en que Godot los pide. */
  programs: PackedProgram[];
}

/** Cuándo hace falta un programa: 0, en la portada; 1, al entrar en la partida; 2, más tarde; -1, nunca. */
export type Turn = -1 | 0 | 1 | 2;
/** [vértices, fragmentos, turno en el ordenador, turno en el móvil]. */
export type PackedProgram = [number, number, Turn, Turn];
export interface RecordedProgram {
  vertex: string;
  fragment: string;
  desktop: Turn;
  mobile: Turn;
}

/** Longitud y 64 bits de huella: basta para reconocer un código sin guardarlo entero. */
export function sourceKey(text: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return `${text.length}:${(a >>> 0).toString(36)}:${(b >>> 0).toString(36)}`;
}

/** Se corta detrás de una línea de cada tantas, siempre las mismas: así los códigos parecidos dan los mismos trozos. */
const CUT = 32;

export function packShaders(made: string, programs: readonly RecordedProgram[]): ShaderPack {
  const lines: string[] = [];
  const lineAt = new Map<string, number>();
  const chunks: number[][] = [];
  const chunkAt = new Map<string, number>();
  const sources: number[][] = [];
  const keys: string[] = [];
  const sourceAt = new Map<string, number>();
  const line = (text: string): number => {
    const seen = lineAt.get(text);
    if (seen !== undefined) return seen;
    lineAt.set(text, lines.length);
    return lines.push(text) - 1;
  };
  const chunk = (runs: number[]): number => {
    const key = runs.join();
    const seen = chunkAt.get(key);
    if (seen !== undefined) return seen;
    chunkAt.set(key, chunks.length);
    return chunks.push(runs) - 1;
  };
  const source = (text: string): number => {
    const key = sourceKey(text);
    const seen = sourceAt.get(key);
    if (seen !== undefined) return seen;
    const out: number[] = [];
    let runs: number[] = [];
    for (const l of text.split('\n')) {
      const n = line(l);
      const k = runs.length;
      if (k && runs[k - 2]! + runs[k - 1]! === n) runs[k - 1]!++;
      else runs.push(n, 1);
      if (n % CUT) continue;
      out.push(chunk(runs));
      runs = [];
    }
    if (runs.length) out.push(chunk(runs));
    sourceAt.set(key, sources.length);
    keys.push(key);
    return sources.push(out) - 1;
  };
  const packed = programs.map((p): PackedProgram => [
    source(p.vertex),
    source(p.fragment),
    p.desktop,
    p.mobile,
  ]);
  return { made, lines, chunks, sources, keys, programs: packed };
}

export function unpackSource(pack: ShaderPack, index: number): string {
  const out: string[] = [];
  for (const c of pack.sources[index]!) {
    const runs = pack.chunks[c]!;
    for (let i = 0; i < runs.length; i += 2)
      for (let k = 0; k < runs[i + 1]!; k++) out.push(pack.lines[runs[i]! + k]!);
  }
  return out.join('\n');
}
