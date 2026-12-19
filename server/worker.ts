// Función de Cloudflare: recibe las partidas y enseña el panel. No lee ni guarda la IP de nadie.

import { parseReport, summarize, type Count, type Report, type ScenarioSummary } from './stats';

interface Statement {
  bind(...values: unknown[]): Statement;
  run(): Promise<unknown>;
  all<T>(): Promise<{ results: T[] }>;
}

export interface Env {
  DB: { prepare(sql: string): Statement };
  /** Web del juego: la única desde la que se aceptan envíos desde un navegador. */
  ALLOWED_ORIGIN: string;
  /** Clave del panel (secreto). */
  PANEL_KEY: string;
}

const TABLE =
  'CREATE TABLE IF NOT EXISTS games (id TEXT PRIMARY KEY, received TEXT, finished INTEGER, data TEXT)';

async function save(env: Env, r: Report): Promise<void> {
  await env.DB.prepare(TABLE).run();
  // Solo la fecha, sin hora. Un avance que llegue tarde no pisa el resultado final.
  await env.DB.prepare(
    `INSERT INTO games (id, received, finished, data) VALUES (?1, date('now'), ?2, ?3)
     ON CONFLICT(id) DO UPDATE SET received = excluded.received, finished = excluded.finished,
     data = excluded.data WHERE excluded.finished >= games.finished`,
  )
    .bind(r.id, r.finished ? 1 : 0, JSON.stringify(r))
    .run();
}

function authorised(request: Request, key: string): boolean {
  const header = request.headers.get('authorization') ?? '';
  if (!key || !header.startsWith('Basic ')) return false;
  let given: string;
  try {
    given = atob(header.slice(6)).split(':').slice(1).join(':');
  } catch {
    return false;
  }
  // Comparación de duración constante: no delata cuántos caracteres se han acertado.
  let diff = given.length ^ key.length;
  for (let i = 0; i < key.length; i++) diff |= key.charCodeAt(i) ^ (given.charCodeAt(i) || 0);
  return diff === 0;
}

const NAMES: Record<string, string> = {
  'uci-kpc': 'UCI (KPC)',
  'medicina-sarm': 'Medicina (SARM)',
  'geriatria-cdiff': 'Geriatría (C. difficile)',
  'cirugia-isq': 'Cirugía (infección quirúrgica)',
  handHygiene: 'Higiene de manos',
  audit: 'Auditoría',
  contactPrecautions: 'Precauciones de contacto',
  isolation: 'Aislamiento o cohorte',
  screening: 'Cribado',
  environment: 'Limpieza y entorno',
  stewardship: 'Optimización de antibióticos',
  bundles: 'Paquetes de medidas',
  admissions: 'Cierre de ingresos',
  investigation: 'Investigación de brote',
  decolonization: 'Descolonización',
  communication: 'Comunicación',
  falsePositive: 'Recibió una falsa alarma',
  hidden: 'Hubo portadores que nunca detectó',
  silent: 'Hubo transmisión sin ninguna alerta',
  undetectedDeath: 'Muerte por una infección no detectada',
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function table(title: string, rows: Count[], total: number): string {
  if (rows.length === 0 || total === 0) return '';
  const body = rows
    .map(
      ([k, n]) =>
        `<tr><td>${esc(NAMES[k] ?? k)}</td><td>${n}</td><td>${Math.round((100 * n) / total)} %</td></tr>`,
    )
    .join('');
  return `<h3>${title}</h3><table><tr><th></th><th>Partidas</th><th>%</th></tr>${body}</table>`;
}

function section(s: ScenarioSummary): string {
  return [
    `<section><h2>${esc(NAMES[s.scenario] ?? s.scenario)}</h2>`,
    `<p>${s.games} partidas, ${s.finished} terminadas, ${s.fired} con cese. `,
    `Estrellas de media: ${s.stars.toFixed(1)}. Portadores sin detectar: ${s.carriersMissedPct} %.`,
    s.games > s.finished ? ` Las no terminadas se quedan de media en el día ${s.abandonedDay}.` : '',
    '</p>',
    table('Fallos señalados en el informe', s.errors, s.finished),
    table('Objetivos no cumplidos', s.missed, s.finished),
    table('Medidas utilizadas', s.used, s.games),
    table('Órdenes rechazadas por el juego', s.rejected, s.games),
    table('Avisos que dejaron sin contestar', s.unanswered, s.games),
    '</section>',
  ].join('');
}

export function panelHtml(reports: readonly Report[]): string {
  const body = summarize(reports).map(section).join('') || '<p>Todavía no hay partidas.</p>';
  return `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Higiea · panel docente</title><style>body{font:16px system-ui;margin:2rem auto;max-width:42rem;padding:0 1rem;color:#2e2b45}
table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #d5d1e8;padding:.3rem;text-align:left}
td+td,th+th{text-align:right;width:6rem}</style><h1>Higiea · panel docente</h1>
<p>Datos anónimos. Con pocas partidas, los porcentajes dicen poco.</p>${body}</html>`;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === '/partida' && request.method === 'POST') {
      const origin = request.headers.get('origin');
      if (origin !== env.ALLOWED_ORIGIN) return new Response(null, { status: 403 });
      const headers = { 'access-control-allow-origin': env.ALLOWED_ORIGIN };
      const report = parseReport(await request.text());
      if (!report) return new Response(null, { status: 400, headers });
      await save(env, report);
      return new Response(null, { status: 204, headers });
    }
    if (pathname === '/panel' && request.method === 'GET') {
      if (!authorised(request, env.PANEL_KEY))
        return new Response('Acceso restringido', {
          status: 401,
          headers: { 'www-authenticate': 'Basic realm="Higiea", charset="UTF-8"' },
        });
      await env.DB.prepare(TABLE).run();
      const { results } = await env.DB.prepare(
        'SELECT data FROM games ORDER BY received DESC LIMIT 5000',
      ).all<{ data: string }>();
      return new Response(panelHtml(results.map((r) => JSON.parse(r.data) as Report)), {
        headers: {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'no-store',
          'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'",
        },
      });
    }
    return new Response(null, { status: 404 });
  },
};
