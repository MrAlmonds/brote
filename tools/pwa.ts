// Lo que la compilación añade alrededor del juego: tamaño y huella de los ficheros de Godot, su versión comprimida y
// el trabajador de servicio (sw.js), que guarda la web en el aparato para abrirla al instante y sin conexión.

import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';
import type { Plugin } from 'vite';

const GODOT = 'public/godot';

const digest = (data: Buffer | string): string =>
  createHash('sha256').update(data).digest('hex').slice(0, 10);

/** Huella del motor y de sus datos: con ella se sabe si la lista de sombreados está al día. */
export const engineMark = (): string =>
  digest(['index.wasm', 'index.pck'].map((f) => digest(readFileSync(join(GODOT, f)))).join());

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
  );
}

/** Dirección pública, para la imagen que sale al compartir el enlace (tiene que ser absoluta). */
function siteUrl(): string | null {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/*$/, '/');
  const [owner, repo] = (process.env.GITHUB_REPOSITORY ?? '').split('/');
  return owner && repo ? `https://${owner.toLowerCase()}.github.io/${repo}/` : null;
}

export function pwa(): Plugin {
  let out = 'dist';
  let building = false;
  return {
    name: 'noso-pwa',
    config(_, { command }) {
      building = command === 'build';
      const info = (file: string) => {
        const data = readFileSync(join(GODOT, file));
        return { size: data.length, v: digest(data) };
      };
      return {
        define: {
          __GODOT__: JSON.stringify({
            packed: building,
            js: info('index.js'),
            wasm: info('index.wasm'),
            pck: info('index.pck'),
            shaders: info('index.shaders.json'),
          }),
        },
      };
    },
    configResolved(config) {
      out = config.build.outDir;
    },
    transformIndexHtml() {
      const site = siteUrl();
      const { name, description } = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8')) as {
        name: string;
        description: string;
      };
      const meta: Record<string, string> = {
        'og:type': 'website',
        'og:title': name,
        'og:description': description,
        ...(site ? { 'og:url': site, 'og:image': `${site}icons/share.jpg` } : {}),
      };
      return [
        { tag: 'meta', attrs: { name: 'description', content: description }, injectTo: 'head' as const },
        ...Object.entries(meta).map(([property, content]) => ({
          tag: 'meta',
          attrs: { property, content },
          injectTo: 'head' as const,
        })),
      ];
    },
    closeBundle() {
      if (!building) return;
      const wasm = join(out, 'godot', 'index.wasm');
      // «.bin» y no «.gz»: así ningún servidor lo descomprime por su cuenta.
      writeFileSync(`${wasm}.bin`, gzipSync(readFileSync(wasm), { level: 9 }));
      const shaders = readFileSync(join(GODOT, 'index.shaders.json'));
      writeFileSync(join(out, 'godot', 'index.shaders.bin'), gzipSync(shaders, { level: 9 }));
      // Se guardan la página, el código, los estilos, las letras y las imágenes; Godot y la música, al pedirlos.
      const files = walk(out)
        .map((f) => relative(out, f).replaceAll('\\', '/'))
        .filter((f) => !f.startsWith('godot/') && !f.startsWith('audio/') && f !== 'sw.js');
      const version = digest(files.map((f) => f + digest(readFileSync(join(out, f)))).join());
      const v = (file: string) => digest(readFileSync(join(GODOT, file)));
      const engine = [
        `godot/index.js?v=${v('index.js')}`,
        `godot/index.wasm.bin?v=${v('index.wasm')}`,
        `godot/index.pck?v=${v('index.pck')}`,
        `godot/index.shaders.bin?v=${v('index.shaders.json')}`,
      ];
      const template = readFileSync('tools/sw.js', 'utf8');
      writeFileSync(
        join(out, 'sw.js'),
        template
          .replace("'__VERSION__'", JSON.stringify(version))
          .replace("['__SHELL__']", JSON.stringify(files))
          .replace("['__ENGINE__']", JSON.stringify(engine)),
      );
      const kb = (f: string) => Math.round(statSync(f).size / 1024);
      console.log(
        `sw.js: ${files.length} ficheros · Godot comprimido: ${kb(`${wasm}.bin`)} de ${kb(wasm)} KB`,
      );
    },
  };
}
