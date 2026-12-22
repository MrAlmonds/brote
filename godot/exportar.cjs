// Exporta el hospital de Godot y lo deja en public/godot, que es lo que carga la web.
// Uso: GODOT=<ruta al ejecutable de consola de Godot 4.8> node godot/exportar.cjs
// Solo se exportan los datos del juego (index.pck): el motor (index.wasm e index.js) ya está en public/godot y no
// cambia. Para cambiarlo, PLANTILLA=<zip compilado con plantilla/compilar.sh>.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const godot = process.env.GODOT;
if (!godot) throw new Error('Define la variable GODOT con la ruta del ejecutable de Godot 4.8.');

const here = __dirname;
const build = path.join(here, 'build');
const out = path.join(here, '..', 'public', 'godot');
fs.mkdirSync(build, { recursive: true });
fs.writeFileSync(path.join(build, '.gdignore'), '');

// Godot solo reimporta si cambia el modelo; aquí también cuenta el guion que lo funde.
const cache = path.join(here, '.godot', 'imported');
const newer = (file) => fs.statSync(path.join(here, 'assets', file)).mtimeMs;
if (fs.existsSync(cache))
  for (const file of fs.readdirSync(cache))
    if (file.startsWith('Clinica.glb') && fs.statSync(path.join(cache, file)).mtimeMs < newer('fundir.gd'))
      fs.rmSync(path.join(cache, file));

const run = (...args) => execFileSync(godot, ['--headless', '--path', here, ...args], { stdio: 'inherit' });
run('--import');
run('--export-pack', 'Web', path.join(build, 'index.pck'));
fs.copyFileSync(path.join(build, 'index.pck'), path.join(out, 'index.pck'));

if (process.env.PLANTILLA) {
  const dir = path.join(build, 'plantilla');
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir);
  execFileSync('unzip', ['-q', path.resolve(process.env.PLANTILLA), '-d', dir]);
  for (const file of ['wasm', 'js', 'audio.worklet.js', 'audio.position.worklet.js'])
    fs.copyFileSync(path.join(dir, `godot.${file}`), path.join(out, `index.${file}`));
}
