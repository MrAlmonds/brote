// Graba qué sombreados compila Godot en la web y los guarda en public/godot/index.shaders.json, para que el navegador
// los tenga listos antes de que hagan falta (src/game/godot/shaders.ts). Hay que repetirlo al publicar otro index.pck
// o index.wasm: un test avisa.
// Uso: npm run build, npm run preview en otra terminal y, después, npm run shaders [dirección]. Necesita Playwright.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { packShaders, type RecordedProgram, type ShaderPack, type Turn } from '../src/game/godot/shaderPack';
import { engineMark } from './pwa';

const OUT = 'public/godot/index.shaders.json';
const url = process.argv[2] ?? 'http://localhost:4173/';
const { chromium } = createRequire(import.meta.url)('playwright');

/** Dentro de la página: apunta cada programa que se enlaza. */
function record(): void {
  const proto = WebGL2RenderingContext.prototype;
  const code = new Map<WebGLShader, string>();
  const parts = new Map<WebGLProgram, WebGLShader[]>();
  const w = window as unknown as { programs: [string, string][] };
  w.programs = [];
  const { shaderSource, attachShader, linkProgram } = proto;
  proto.shaderSource = function (s, text) {
    code.set(s, text);
    shaderSource.call(this, s, text);
  };
  proto.attachShader = function (p, s) {
    parts.set(p, [...(parts.get(p) ?? []), s]);
    attachShader.call(this, p, s);
  };
  proto.linkProgram = function (p) {
    const of = (type: number) =>
      code.get(parts.get(p)!.find((s) => this.getShaderParameter(s, this.SHADER_TYPE) === type)!)!;
    if ((this.canvas as HTMLCanvasElement).id === 'godot-canvas')
      w.programs.push([of(this.VERTEX_SHADER), of(this.FRAGMENT_SHADER)]);
    linkProgram.call(this, p);
  };
}

/** Lo que se enseña, en orden: lo primero que se ve es lo primero que se compila. */
const STEPS: [string, object[]][] = [
  ['calor', [{ type: 'heat', on: true }]],
  ['calle', [{ type: 'street', on: true }]],
  ['calle a pie', [{ type: 'walk', on: true, street: true, from: '' }]],
  ['planta', [{ type: 'street', on: false }]],
  ['a pie', [{ type: 'walk', on: true, street: false, from: '' }]],
  ['linterna', [{ type: 'lamp', on: true, marks: ['rail'], near: false }]],
];

/** Cada programa, con el turno en que hizo falta. */
async function tour(mobile: boolean): Promise<[string, string, Turn][]> {
  const browser = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 700 } : { width: 900, height: 560 },
    isMobile: mobile,
    hasTouch: mobile,
    serviceWorkers: 'block',
  });
  page.setDefaultTimeout(180_000);
  // Con la lista anterior delante no se vería todo lo que pide Godot.
  await page.route('**/index.shaders.*', (r: { abort(): void }) => r.abort());
  page.on('pageerror', (e: Error) => console.error(e.message));
  // tsx nombra las funciones con una ayuda suya que en la página no existe.
  await page.addInitScript('globalThis.__name = (f) => f');
  await page.addInitScript(record);
  await page.goto(url);
  const count = (): Promise<number> => page.evaluate('window.programs.length');
  const settle = async (what: string) => {
    let before = -1;
    for (let now = await count(); now !== before; now = await count()) {
      before = now;
      await page.waitForTimeout(2500);
    }
    console.log(`${mobile ? 'móvil' : 'escritorio'} · ${what}: ${before}`);
  };
  await page.waitForSelector('.menu-backdrop.is-live');
  await settle('portada');
  const cover = await count();
  await page.click('.menu .btn-primary');
  await page.waitForSelector('.map-loading', { state: 'detached' });
  await settle('partida');
  const entry = await count();
  const last = `(() => {
    const push = higieaHost.queue.push.bind(higieaHost.queue);
    higieaHost.queue.push = (...m) => {
      for (const x of m) if (x.type === 'street') window.lastStreet = x;
      return push(...m.filter((x) => !window.driven || x.type === 'frame'));
    };
    window.drive = (list) => { window.driven = true; push(...list); };
  })()`;
  await page.evaluate(last);
  for (const [what, messages] of STEPS) {
    const list = messages.map((m) => ({
      words: {},
      lite: mobile,
      still: false,
      hour: 11,
      state: {},
      bed: '1',
      ...m,
    }));
    await page.evaluate(`window.drive(${JSON.stringify(list)})`);
    await settle(what);
  }
  const programs: [string, string][] = await page.evaluate('window.programs');
  await browser.close();
  return programs.map(([v, f], i) => [v, f, i < cover ? 0 : i < entry ? 1 : 2]);
}

const [desktop, mobile] = await Promise.all([tour(false), tour(true)]);
const all = new Map<string, RecordedProgram>();
for (const [list, device] of [
  [desktop, 'desktop'],
  [mobile, 'mobile'],
] as const)
  for (const [vertex, fragment, turn] of list) {
    const key = `${vertex}\0${fragment}`;
    const p = all.get(key) ?? { vertex, fragment, desktop: -1 as Turn, mobile: -1 as Turn };
    if (p[device] < 0) p[device] = turn;
    all.set(key, p);
  }
const pack: ShaderPack = packShaders(engineMark(), [...all.values()]);
const before = existsSync(OUT) ? (JSON.parse(readFileSync(OUT, 'utf8')) as ShaderPack).programs.length : 0;
writeFileSync(OUT, `${JSON.stringify(pack)}\n`);
console.log(`${OUT}: ${pack.programs.length} programas (antes, ${before})`);
