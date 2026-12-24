require('../../node_modules/esbuild').buildSync({
  entryPoints: ['sim/bridge.ts'],
  bundle: true,
  platform: 'node',
  target: 'node20',
  outfile: 'sim/motor.cjs',
  charset: 'utf8',
});
