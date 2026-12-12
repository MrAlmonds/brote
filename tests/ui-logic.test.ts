import { describe, expect, it } from 'vitest';
import { createSim, type ObservableEvent } from '../src/engine';
import { uciKpc } from '../src/scenarios';
import { createTranslator, dictionaries } from '../src/i18n';
import { FEED_LIMIT, feedEvents, pushFeed } from '../src/app/feed';
import { formatCost, formatNumber, leverLabel } from '../src/ui/format';

const t = createTranslator(dictionaries.es, 'es');

function collect(seed: number, ticks: number): ObservableEvent[] {
  const sim = createSim(uciKpc, seed);
  const all: ObservableEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    sim.run(1);
    all.push(...sim.getView().events);
  }
  return all;
}

describe('registro de la planta', () => {
  const events = collect(5, 24 * 10);

  it('descarta el ruido (contactos, higiene, relevos) y los negativos', () => {
    const f = feedEvents(events);
    expect(f.length).toBeGreaterThan(0);
    expect(f.some((e) => e.type === 'contact' || e.type === 'handHygiene')).toBe(false);
    expect(f.every((e) => e.type !== 'labResult' || e.result.positive)).toBe(true);
    expect(f.every((e) => e.type !== 'cleaning' || e.kind === 'terminal')).toBe(true);
  });

  it('pone lo más reciente arriba y respeta el límite', () => {
    let feed: ObservableEvent[] = [];
    for (let i = 0; i < events.length; i += 24) feed = pushFeed(feed, events.slice(i, i + 24));
    expect(feed.length).toBeLessThanOrEqual(FEED_LIMIT);
    for (let i = 1; i < feed.length; i++) expect(feed[i - 1]!.tick).toBeGreaterThanOrEqual(feed[i]!.tick);
  });

  it('sin eventos nuevos devuelve el mismo registro', () => {
    const feed = pushFeed([], events);
    expect(pushFeed(feed, [])).toBe(feed);
  });
});

describe('formato', () => {
  it('cifras con separadores del idioma', () => {
    expect(formatNumber('es', 15000)).toBe('15.000');
    expect(formatNumber('en', 15000)).toBe('15,000');
    expect(formatNumber('es', 1.25, 1)).toMatch(/^1,[23]$/);
  });

  it('costes: euros, horas, unidad y gratuito', () => {
    expect(formatCost(t, 'es', { euros: 0, hours: 0 })).toBe(t('ui.cost.free'));
    const c = formatCost(t, 'es', { euros: 1500, hours: 8 });
    expect(c).toContain(formatNumber('es', 1500));
    expect(c).toContain('8');
    expect(formatCost(t, 'es', { euros: 30, hours: 0 }, 'perSample')).toContain(t('ui.cost.unit.perSample'));
    for (const unit of ['perDay', 'perWeek', 'perPatientDay', 'perIsolate'] as const)
      expect(formatCost(t, 'es', { euros: 1, hours: 0 }, unit)).not.toContain('ui.cost');
  });

  it('nombre de las palancas suspendidas', () => {
    expect(leverLabel(t, 'bundle:cvc')).toContain(t('ui.actions.bundle.cvc'));
    expect(leverLabel(t, 'audit')).not.toContain('ui.');
  });
});
