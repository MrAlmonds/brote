// Exporta el hospital de Godot y lo deja en public/godot, que es lo que carga la web.
// Uso: GODOT=<ruta al ejecutable de consola de Godot 4.8> node godot/exportar.cjs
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

const run = (...args) => execFileSync(godot, ['--headless', '--path', here, ...args], { stdio: 'inherit' });
run('--import');
run('--export-release', 'Web', path.join(build, 'index.html'));

for (const file of fs.readdirSync(build))
  if (/\.(wasm|pck|worklet\.js)$/.test(file) || file === 'index.js')
    fs.copyFileSync(path.join(build, file), path.join(out, file));
fs.copyFileSync(path.join(here, 'assets', 'Clinica.glb'), path.join(out, 'Clinica.glb'));
