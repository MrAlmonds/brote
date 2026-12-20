// Mientras se está en el menú se descargan los ficheros de Godot (varios MB), para que al empezar
// una partida el hospital salga antes. Sin ahorro de datos activado y solo una vez.
const FILES = ['index.js', 'index.pck', 'Clinica.glb', 'index.wasm'];
let warmed = false;

export function warmGodot(): void {
  if (warmed || typeof document === 'undefined') return;
  const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (nav.connection?.saveData) return;
  warmed = true;
  const base = new URL(`${import.meta.env.BASE_URL}godot/`, document.baseURI).href;
  for (const file of FILES) {
    const link = document.createElement('link');
    link.rel = 'prefetch';
    link.href = `${base}${file}`;
    link.as = file.endsWith('.wasm') ? 'fetch' : file.endsWith('.js') ? 'script' : 'fetch';
    link.crossOrigin = 'anonymous';
    document.head.append(link);
  }
}
