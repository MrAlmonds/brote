const path = require('node:path');
require('../../node_modules/esbuild').buildSync({
  entryPoints: ['web/entry.js'],
  bundle: true,
  minify: true,
  platform: 'browser',
  format: 'iife',
  charset: 'utf8',
  alias: { 'node:fs': path.resolve('web/fs.js'), 'node:path': path.resolve('web/path.js') },
  banner: { js: "var process={argv:['','','s'],exit(){}};" },
  outfile: 'build/motor.js',
});
