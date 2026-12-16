import { describe, expect, it } from 'vitest';
import worker, { panelHtml, type Env } from '../server/worker';
import { parseReport, summarize } from '../server/stats';
import { progressReport } from '../src/app/telemetry';

const ID = '123e4567-e89b-12d3-a456-426614174000';
const game = {
  scenarioId: 'uci-kpc',
  tick: 200,
  log: [
    { tick: 1, action: { type: 'hygieneCampaign' as const } },
    { tick: 2, action: { type: 'uvDisinfection' as const, roomId: 'r1' }, rejected: 'occupied' },
  ],
  events: [],
};

describe('registro anónimo', () => {
  it('el envío no lleva semilla ni identificadores del jugador', () => {
    const r = progressReport(ID, { ...game, seed: 123456 } as typeof game);
    expect(Object.keys(r).sort()).toEqual([
      'day',
      'decisions',
      'events',
      'finished',
      'id',
      'rejected',
      'scenario',
      'used',
      'v',
    ]);
    expect(JSON.stringify(r)).not.toContain('123456');
  });

  it('lo que envía el juego lo entiende el servidor', () => {
    const r = parseReport(JSON.stringify(progressReport(ID, game)));
    expect(r?.used).toEqual(['handHygiene']);
    expect(r?.rejected).toEqual(['uvDisinfection']);
  });

  it('descarta lo que no es una partida y el texto que no es un identificador', () => {
    expect(parseReport('no')).toBeNull();
    expect(parseReport(JSON.stringify({ v: 1, id: 'x', scenario: 'uci-kpc' }))).toBeNull();
    expect(parseReport('x'.repeat(30_000))).toBeNull();
    const r = parseReport(JSON.stringify({ v: 1, id: ID, scenario: 'uci-kpc', used: ['<script>'] }));
    expect(r?.used).toEqual([]);
  });

  it('el resumen cuenta partidas, no veces', () => {
    const r = parseReport(
      JSON.stringify({ v: 1, id: ID, scenario: 'uci-kpc', rejected: ['a', 'a'], finished: false, day: 9 }),
    )!;
    expect(summarize([r])[0]).toMatchObject({ games: 1, finished: 0, abandonedDay: 9, rejected: [['a', 1]] });
    expect(panelHtml([r])).toContain('UCI (KPC)');
  });

  const env = (rows: string[]): Env => ({
    ALLOWED_ORIGIN: 'https://juego.test',
    PANEL_KEY: 'clave',
    DB: {
      prepare: () => {
        const st = {
          bind: () => st,
          run: async () => void rows.push('run'),
          all: async <T>() => ({ results: [] as T[] }),
        };
        return st;
      },
    },
  });

  it('solo acepta envíos de la web del juego', async () => {
    const post = (origin: string) =>
      worker.fetch(
        new Request('https://s.test/partida', {
          method: 'POST',
          headers: { origin },
          body: JSON.stringify(progressReport(ID, game)),
        }),
        env([]),
      );
    expect((await post('https://otra.test')).status).toBe(403);
    expect((await post('https://juego.test')).status).toBe(204);
  });

  it('el panel pide la clave', async () => {
    const get = (key?: string) =>
      worker.fetch(
        new Request(
          'https://s.test/panel',
          key ? { headers: { authorization: `Basic ${btoa(`x:${key}`)}` } } : {},
        ),
        env([]),
      );
    expect((await get()).status).toBe(401);
    expect((await get('mala')).status).toBe(401);
    expect((await get('clave')).status).toBe(200);
  });
});
