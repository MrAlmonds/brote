// Juega partidas enteras en la web compilada, solo con los botones: menú, avisos, reunión del lunes, guardar y
// continuar, fin de partida e informe. Falla si hay un error en la página, un texto sin traducir o algo se sale.
// Uso: npm run build, npm run preview en otra terminal y, después,
//   node tools/partida.cjs [dirección] [--capturas carpeta]. Necesita Playwright.
// No dibuja la planta (Godot): para eso está godot/banco.
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');

const args = process.argv.slice(2);
const at = args.indexOf('--capturas');
const shots = at >= 0 ? args.splice(at, 2)[1] : null;
const url = args[0] ?? 'http://localhost:4173/';
if (shots) fs.mkdirSync(shots, { recursive: true });

const GAMES = [
  { scenario: 'uci-kpc', locale: 'es-ES', width: 390, height: 844 },
  { scenario: 'medicina-sarm', locale: 'ca-ES', width: 1280, height: 720 },
  { scenario: 'geriatria-cdiff', locale: 'en-GB', width: 320, height: 640 },
  { scenario: 'cirugia-isq', locale: 'es-ES', width: 844, height: 390 },
  { scenario: 'onco-aspergillus', locale: 'ca-ES', width: 390, height: 844 },
];

/** Un fotograma vale 250 ms de juego: a ×4, una hora por fotograma. */
function fastFrames() {
  let now = 0;
  let id = 0;
  const queue = new Map();
  const ch = new MessageChannel();
  ch.port1.onmessage = () => {
    now += 250;
    const run = [...queue.values()];
    queue.clear();
    for (const cb of run) cb(now);
  };
  window.requestAnimationFrame = (cb) => {
    queue.set(++id, cb);
    if (queue.size === 1) ch.port2.postMessage(0);
    return id;
  };
  window.cancelAnimationFrame = (n) => queue.delete(n);
}

/** Da un paso: contesta lo que haya delante y, si el reloj está parado, lo pone en marcha. */
function step({ untilDay }) {
  const day = Number(document.querySelector('.clock-day')?.textContent.match(/\d+/)?.[0] ?? 0);
  if (document.querySelector('.modal.end')) return { day, end: true };
  if (untilDay && day >= untilDay) return { day, reached: true };
  const event = document.querySelector('.modal.event');
  if (event) {
    const follows = !!event.querySelector('.follows');
    const title = event.querySelector('h2').textContent;
    // El primer aviso encadenado se deja abierto una vez, para mirarlo.
    if (follows && !window.peeked) {
      window.peeked = true;
      return { day, title, follows, peek: true };
    }
    event.querySelector('.modal-options button:not([disabled])').click();
    return { day, title, follows };
  }
  const chip = document.querySelector('.deferred-chip');
  if (chip) {
    chip.click();
    return { day };
  }
  document.querySelector('.clock .btn-icon.btn-primary:not([disabled])')?.click();
  return { day };
}

const overflow = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
/** Claves de traducción a la vista («ui.menu.algo»). */
const rawKeys = (page) =>
  page.evaluate(
    () => document.body.innerText.match(/\b(?:ui|events|scenarios|characters)\.[a-zA-Z-]+\.[\w.-]+/g) ?? [],
  );

async function play(browser, g) {
  const problems = [];
  const seen = new Set();
  const chained = new Set();
  const context = await browser.newContext({
    viewport: { width: g.width, height: g.height },
    locale: g.locale,
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30_000);
  page.on('pageerror', (e) => problems.push(`error: ${e.message}`));
  await page.addInitScript(fastFrames);
  await page.route('**/godot/index.*', (r) => r.abort());
  // El registro anónimo no tiene que recibir partidas de prueba.
  await page.route(
    (u) => u.origin !== new URL(url).origin,
    (r) => r.abort(),
  );
  const check = async (where) => {
    const px = await overflow(page);
    if (px > 0) problems.push(`${where}: se sale ${px} px por la derecha`);
    for (const k of new Set(await rawKeys(page))) problems.push(`${where}: clave sin traducir ${k}`);
    if (shots) await page.screenshot({ path: path.join(shots, `${g.scenario}-${where}.png`) });
  };
  const advance = async (untilDay) => {
    let before = 0;
    for (let i = 0; i < 6000; i++) {
      const r = await page.evaluate(step, { untilDay });
      if (r.title) seen.add(r.title);
      if (r.follows) chained.add(r.title);
      if (r.peek) await check('encadenado');
      if (r.end || r.reached) return { ...r, day: r.day || before };
      before = r.day;
      await page.waitForTimeout(15);
    }
    throw new Error('la partida no avanza');
  };

  await page.goto(`${url}?seed=8`);
  await page.waitForSelector('form.menu-form');
  await check('menu');
  const tutorial = page.locator('form.menu-form input[role=switch]').first();
  if ((await tutorial.count()) && (await tutorial.isChecked())) await tutorial.uncheck({ force: true });
  await page.locator(`input[type=radio][value="${g.scenario}"]`).check({ force: true });
  await page.locator('form.menu-form button[type=submit]').click();
  const mission = await page.locator('.modal.briefing q').textContent();
  await page.locator('.modal [data-autofocus]').first().click();

  // Los juegos del ordenador: se abren desde la pausa, se juega a uno hasta perder (cada partida, a otro) y se vuelve.
  await page.keyboard.press('Escape');
  await page.locator('.arcade-open').click();
  await page.waitForSelector('.desk-game');
  await check('ordenador');
  const day = await page.locator('.clock-day').textContent();
  await page
    .locator('.desk-game')
    .nth(GAMES.indexOf(g) % 3)
    .click();
  await page.waitForSelector('.arcade-rules');
  await check('arcade');
  await page.locator('.arcade-card .btn-primary').click();
  await page.waitForSelector('.arcade-final', { timeout: 60_000 });
  await check('arcade-final');
  await page.locator('.arcade-card .btn:not(.btn-primary)').click();
  await page.locator('.desk-leave').click();
  if (await page.locator('.arcade').count()) problems.push('arcade: no se cierra');
  if ((await page.locator('.clock-day').textContent()) !== day) problems.push('arcade: el reloj no se para');

  await page.locator('.speeds .seg').last().click();

  // Media partida, recargar y continuar: el motor tiene que rehacerla igual.
  const half = await advance(40);
  await check('partida');
  await page.reload();
  await page.locator('.menu-continue button').click();
  await page.waitForSelector('.topbar');
  const back = Number((await page.locator('.clock-day').textContent()).match(/\d+/)[0]);
  if (Math.abs(back - half.day) > 1) problems.push(`continuar: día ${back} en vez de ${half.day}`);
  await page.locator('.speeds .seg').last().click();
  const last = await advance(0);

  await page.locator('.modal.end .btn-primary:not([disabled])').click();
  await page.waitForSelector('.db-compare');
  await page.waitForTimeout(500);
  await check('informe');
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
  await page.waitForTimeout(300);
  await check('informe-abierto');
  const logros = await page.locator('.achievement.is-earned').count();
  // La imagen del resultado: aquí no hay menú de compartir, así que se descarga.
  const [image] = await Promise.all([
    page.waitForEvent('download', { timeout: 10000 }).catch(() => null),
    page.locator('.db-share .btn').click(),
  ]);
  const png = image && fs.readFileSync(await image.path());
  if (!png || png.length < 20000) problems.push('compartir: no sale la imagen');
  else if (shots) fs.writeFileSync(path.join(shots, `${g.scenario}-compartir.png`), png);
  // Repetir desde el informe es repetir la misma planta.
  await page.locator('footer.db-actions .btn-primary').click();
  const again = await page.locator('.modal.briefing q').textContent();
  if (again !== mission) problems.push('repetir: el informe lleva a otra planta');
  await context.close();
  return { ...g, day: last.day, seen: seen.size, chained: [...chained], logros, problems };
}

(async () => {
  const browser = await chromium.launch();
  const results = await Promise.all(
    GAMES.map((g) => play(browser, g).catch((e) => ({ ...g, problems: [`se ha parado: ${e.message}`] }))),
  );
  await browser.close();
  for (const r of results) {
    console.log(
      `${r.problems.length ? 'MAL ' : 'BIEN'} ${r.scenario} (${r.locale}, ${r.width} px): día ${r.day}, ` +
        `${r.seen} avisos distintos, ${r.logros} logros; encadenados: ${r.chained?.join(' · ') || 'ninguno'}`,
    );
    for (const p of r.problems) console.log(`     ${p}`);
  }
  process.exit(results.some((r) => r.problems.length) ? 1 : 0);
})();
