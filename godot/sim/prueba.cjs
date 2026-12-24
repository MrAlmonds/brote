const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'brote-'));
const dir = path.join(root, 'sesion');
fs.mkdirSync(dir);
const child = spawn(process.execPath, [path.join(__dirname, 'motor.cjs'), dir], { stdio: 'inherit' });
async function send(op, args = {}) {
  const tmp = path.join(dir, 'tmp'),
    out = path.join(dir, 'out');
  fs.writeFileSync(tmp, JSON.stringify({ op, lang: 'es', ...args }));
  fs.renameSync(tmp, path.join(dir, 'in'));
  for (let i = 0; i < 600; i++) {
    await new Promise((r) => setTimeout(r, 15));
    if (!fs.existsSync(out)) continue;
    const s = JSON.parse(fs.readFileSync(out, 'utf8'));
    fs.unlinkSync(out);
    assert(!s.error);
    return s;
  }
  throw Error('timeout ' + op);
}
async function run() {
  for (const [id, n] of Object.entries({
    'uci-kpc': 12,
    'medicina-sarm': 30,
    'geriatria-cdiff': 24,
    'cirugia-isq': 26,
    'onco-aspergillus': 16,
  })) {
    const s = await send('new', { id, seed: 1234 });
    assert.equal(s.beds.length, n);
    assert.equal(s.focus, id);
    const t = await send('step', { action: { type: 'setAdmissionScreening', enabled: true } });
    assert.equal(t.tick, 1);
    assert(t.switches.setAdmissionScreening);
    for (const [unit, lang] of [
      ['cafe', 'en'],
      ['lab', 'ca'],
    ]) {
      const v = await send('step', { unit, lang });
      assert.equal(v.beds.length, 0);
      assert.equal(v.unit, unit);
    }
    const a = await send('save');
    await send('step');
    const b = await send('load');
    for (const key of ['focus', 'tick', 'beds', 'meters', 'sir', 'switches', 'results'])
      assert.deepEqual(a[key], b[key]);
    console.log(id, 'OK');
  }
}
run()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => {
    child.kill();
    fs.rmSync(root, { recursive: true, force: true });
  });
