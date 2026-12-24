// Godot compila sus sombreados de uno en uno, justo cuando los necesita, y la página se para hasta tener cada uno: era
// casi todo lo que se tardaba en entrar a la partida. Aquí se mandan compilar varios a la vez (el navegador los reparte
// entre los núcleos): los de la portada, mientras se descarga el motor; los de la planta, mientras se mira el menú.
// Cuando Godot pide uno, se le da hecho.
// Si la lista no llega o no coincide con lo que pide, Godot lo compila como siempre: solo se pierde la ventaja.

import { sourceKey, unpackSource, type ShaderPack, type Turn } from './shaderPack';

/** Los mismos con los que Godot pide el suyo: el lienzo solo tiene un contexto y se queda con los del primero. */
const CONTEXT: WebGLContextAttributes = {
  alpha: false,
  depth: true,
  stencil: false,
  antialias: false,
  premultipliedAlpha: true,
  preserveDrawingBuffer: true,
  powerPreference: 'default',
  failIfMajorPerformanceCaveat: false,
};
/** Cuántos se compilan a la vez mientras se mira el menú: que no le quiten el sitio. */
const AT_ONCE = 8;
const PUMP_MS = 16;
/** Sin la extensión no se sabe cuáles están ya, y en un aparato lento se sabe tarde: se manda al menos uno cada tanto. */
const PATIENCE_MS = 25;

/** Funciones de WebGL cuyo primer dato es un programa (`linkProgram` va aparte). */
const TAKES_PROGRAM = [
  'getActiveAttrib',
  'getActiveUniform',
  'getActiveUniformBlockName',
  'getActiveUniformBlockParameter',
  'getActiveUniforms',
  'getAttribLocation',
  'getFragDataLocation',
  'getProgramInfoLog',
  'getProgramParameter',
  'getUniform',
  'getUniformBlockIndex',
  'getUniformIndices',
  'getUniformLocation',
  'uniformBlockBinding',
  'useProgram',
  'validateProgram',
] as const;

/** Lo que cuelga de los objetos de Godot: una propiedad es más rápida que un mapa, y `useProgram` se llama sin parar. */
interface Tagged extends WebGLProgram {
  twin?: WebGLProgram;
  parts?: WebGLShader[];
  /** Se sabe que está enlazado: no hace falta volver a preguntarlo. */
  linked?: boolean;
  /** Tiene ajustes propios antes de enlazar: no vale uno ya hecho. */
  special?: boolean;
}
interface Pending extends WebGLShader {
  vertex?: boolean;
  source?: string;
  waiting?: boolean;
}

interface Item {
  key: string;
  pair: [number, number];
  turn: Turn;
}

/**
 * Prepara el lienzo antes que Godot: hay que llamarla antes de arrancar el motor. Devuelve cómo decir hasta qué turno
 * se puede ir adelantando trabajo; empieza en el de la portada.
 */
export function warmShaders(
  canvas: HTMLCanvasElement,
  list: Promise<ShaderPack | null>,
  mobile: boolean,
): (turn: Turn) => void {
  const gl = canvas.getContext('webgl2', CONTEXT);
  if (!gl) return () => undefined;
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  let pack: ShaderPack | null = null;
  let queue: Item[] = [];
  /** Hasta qué turno se puede ir adelantando. */
  let open: Turn = 0;
  let pumping = false;
  let lastSent = 0;
  const made = new Map<string, WebGLProgram>();
  let busy: WebGLProgram[] = [];

  // Las funciones de verdad, antes de cambiarlas.
  const real = {
    createShader: gl.createShader.bind(gl),
    shaderSource: gl.shaderSource.bind(gl),
    compileShader: gl.compileShader.bind(gl),
    getShaderParameter: gl.getShaderParameter.bind(gl),
    attachShader: gl.attachShader.bind(gl),
    linkProgram: gl.linkProgram.bind(gl),
    getProgramParameter: gl.getProgramParameter.bind(gl),
    deleteProgram: gl.deleteProgram.bind(gl),
    transformFeedbackVaryings: gl.transformFeedbackVaryings.bind(gl),
    bindAttribLocation: gl.bindAttribLocation.bind(gl),
  };

  const submit = ({ key, pair }: Item): void => {
    const program = gl.createProgram();
    if (!program || !pack) return;
    pair.forEach((index, i) => {
      const shader = real.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER);
      if (!shader) return;
      real.shaderSource(shader, unpackSource(pack!, index));
      real.compileShader(shader);
      real.attachShader(program, shader);
      // Se borra solo cuando se borre el programa.
      gl.deleteShader(shader);
    });
    real.linkProgram(program);
    made.set(key, program);
    busy.push(program);
  };
  /** Saca de la cola los de los turnos pedidos, como mucho `most`. */
  const next = (turn: Turn, most = Infinity): Item[] => {
    let n = 0;
    while (n < queue.length && n < most && queue[n]!.turn <= turn) n++;
    return queue.splice(0, n);
  };
  const pump = (): void => {
    pumping = !gl.isContextLost() && queue.length > 0 && queue[0]!.turn <= open;
    if (!pumping) return;
    busy = parallel ? busy.filter((p) => !real.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR)) : [];
    const now = performance.now();
    const least = Math.min(AT_ONCE, Math.floor((now - lastSent) / PATIENCE_MS));
    const batch = next(open, Math.max(least, parallel ? AT_ONCE - busy.length : 0));
    if (batch.length) lastSent = now;
    for (const item of batch) submit(item);
    setTimeout(pump, PUMP_MS);
  };
  void list.then((p) => {
    if (!p) return;
    pack = p;
    queue = p.programs
      .map(([v, f, desktop, phone]): Item => ({
        key: `${p.keys[v]} ${p.keys[f]}`,
        pair: [v, f],
        turn: mobile ? phone : desktop,
      }))
      .filter((item) => item.turn >= 0)
      .sort((a, b) => a.turn - b.turn);
    if (pumping) return;
    lastSent = performance.now();
    pump();
  });

  // ── Lo que ve Godot ────────────────────────────────────────────────────────
  gl.createShader = (type) => {
    const shader: Pending | null = real.createShader(type);
    if (shader) shader.vertex = type === gl.VERTEX_SHADER;
    return shader;
  };
  gl.shaderSource = (shader: Pending, source) => {
    shader.source = source;
  };
  // Todavía no se compila: hasta enlazar no se sabe si ya está hecho.
  gl.compileShader = (shader: Pending) => {
    shader.waiting = true;
  };
  gl.getShaderParameter = (shader: Pending, what) =>
    shader.waiting && what === gl.COMPILE_STATUS ? true : real.getShaderParameter(shader, what);
  gl.attachShader = (program: Tagged, shader) => {
    (program.parts ??= []).push(shader);
    real.attachShader(program, shader);
  };
  gl.transformFeedbackVaryings = (program: Tagged, names, mode) => {
    program.special = true;
    real.transformFeedbackVaryings(program, names, mode);
  };
  gl.bindAttribLocation = (program: Tagged, index, name) => {
    program.special = true;
    real.bindAttribLocation(program, index, name);
  };
  gl.linkProgram = (program: Tagged) => {
    const parts = (program.parts ?? []) as Pending[];
    program.parts = undefined;
    const twin = program.special ? null : take(parts);
    if (twin) {
      program.twin = twin;
      program.linked = true;
      return;
    }
    for (const s of parts) {
      if (!s.waiting) continue;
      real.shaderSource(s, s.source ?? '');
      real.compileShader(s);
      s.waiting = false;
      s.source = undefined;
    }
    real.linkProgram(program);
  };
  gl.deleteProgram = (program: Tagged | null) => {
    if (program?.twin) real.deleteProgram(program.twin);
    real.deleteProgram(program);
  };
  const calls = gl as unknown as Record<string, (program: Tagged | null, ...rest: unknown[]) => unknown>;
  for (const name of TAKES_PROGRAM) {
    const original = calls[name]!.bind(gl);
    calls[name] = (program, ...rest) => original(program?.twin ?? program, ...rest);
  }
  const parameter = gl.getProgramParameter;
  gl.getProgramParameter = (program: Tagged, what) =>
    program.linked && what === gl.LINK_STATUS ? true : parameter(program, what);

  /** El programa ya hecho con ese código, si lo hay. Cada uno se da una sola vez: guarda sus propios valores. */
  function take(parts: Pending[]): WebGLProgram | null {
    if (!pack || parts.length !== 2) return null;
    const [v, f] = parts[0]!.vertex ? parts : [parts[1]!, parts[0]!];
    const key = `${sourceKey(v!.source ?? '')} ${sourceKey(f!.source ?? '')}`;
    // Desde que Godot empieza a pedir, la página se para hasta que acaba: lo que falte de lo que toca ahora se manda
    // ya, todo a la vez. Si pide algo suelto de más adelante, lo demás puede esperar.
    const at = queue.findIndex((item) => item.key === key);
    if (at >= 0) {
      const { turn } = queue[at]!;
      for (const item of turn <= open ? next(turn) : queue.splice(at, 1)) submit(item);
    }
    const program = made.get(key);
    if (!program) return null;
    made.delete(key);
    if (real.getProgramParameter(program, gl!.LINK_STATUS)) return program;
    real.deleteProgram(program);
    return null;
  }

  return (turn) => {
    if (turn <= open) return;
    open = turn;
    if (pumping) return;
    lastSent = performance.now();
    pump();
  };
}
