// Dibuja los retratos de los personajes con los modelos del juego y los guarda en src/assets/retratos.
// Uso: npm run dev en otra terminal y, después, node tools/retratos.cjs [dirección]. Necesita Playwright.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const url = process.argv[2] ?? 'http://localhost:5173/';
const out = path.join(__dirname, '..', 'src', 'assets', 'retratos');

(async () => {
  const browser = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'],
  });
  const page = await browser.newPage();
  await page.route('**/godot/index.*', (r) => r.abort());
  await page.goto(url);
  const faces = await page.evaluate(async () =>
    (await import('/src/game/view3d/portraits.ts')).drawPortraits(),
  );
  fs.mkdirSync(out, { recursive: true });
  for (const [id, data] of Object.entries(faces)) {
    const file = path.join(out, `${id}.webp`);
    fs.writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
    console.log(id, fs.statSync(file).size);
  }
  await browser.close();
})();
