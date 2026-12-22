import { describe, expect, it } from 'vitest';
import { createTranslator, detectLocale, dictionaries, isPluralNode, LOCALES, type Dict } from '../src/i18n';

/** Aplana un diccionario a { "a.b.c": "texto" }. Los nodos plurales se tratan como hojas. */
function flatten(dict: Dict, prefix = ''): Map<string, string | Dict> {
  const out = new Map<string, string | Dict>();
  for (const [k, v] of Object.entries(dict)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string' || isPluralNode(v)) out.set(key, v);
    else for (const [fk, fv] of flatten(v, key)) out.set(fk, fv);
  }
  return out;
}

function placeholders(value: string | Dict): string[] {
  const text = typeof value === 'string' ? value : Object.values(value).join(' ');
  // {n} y {n|uno|varios} son el mismo marcador.
  return [...new Set([...text.matchAll(/\{(\w+)(?:\|[^{}]*)?\}/g)].map((m) => m[1]!))].sort();
}

const flat = Object.fromEntries(LOCALES.map((l) => [l, flatten(dictionaries[l])])) as Record<
  (typeof LOCALES)[number],
  Map<string, string | Dict>
>;
const allKeys = [...new Set(LOCALES.flatMap((l) => [...flat[l].keys()]))].sort();

describe('i18n: completitud de los diccionarios', () => {
  it.each(LOCALES)('a %s no le falta ninguna clave', (locale) => {
    const missing = allKeys.filter((k) => !flat[locale].has(k));
    expect(missing).toEqual([]);
  });

  it.each(LOCALES)('%s no tiene textos vacíos', (locale) => {
    const empty = [...flat[locale]].filter(([, v]) => typeof v === 'string' && v.trim() === '');
    expect(empty.map(([k]) => k)).toEqual([]);
  });

  it('los marcadores {param} coinciden entre idiomas', () => {
    const mismatches = allKeys.filter((k) => {
      const [first, ...rest] = LOCALES.map((l) => placeholders(flat[l].get(k) ?? ''));
      return rest.some((p) => JSON.stringify(p) !== JSON.stringify(first));
    });
    expect(mismatches).toEqual([]);
  });

  it.each(LOCALES)('los plurales de %s cubren las categorías que usan los recuentos enteros', (locale) => {
    // CLDR define "many" en ca/es solo para millones exactos (1.000.000); t() recurre a "other" en ese caso.
    const rules = new Intl.PluralRules(locale);
    const needed = [...new Set(Array.from({ length: 10_001 }, (_, n) => rules.select(n)))];
    const gaps = [...flat[locale]]
      .filter(([, v]) => typeof v !== 'string')
      .filter(([, v]) => needed.some((c) => !(c in (v as Dict))))
      .map(([k]) => k);
    expect(gaps).toEqual([]);
  });
});

describe('i18n: helper t()', () => {
  const dict: Dict = { a: { hello: 'Hola {name}' }, n: { one: '{count} día', other: '{count} días' } };
  const t = createTranslator(dict, 'es');

  it('interpola parámetros', () => expect(t('a.hello', { name: 'Marta' })).toBe('Hola Marta'));
  it('elige el plural', () => {
    expect(t('n', { count: 1 })).toBe('1 día');
    expect(t('n', { count: 3 })).toBe('3 días');
  });
  it('concuerda una palabra con un número dentro de la frase', () => {
    const inline = createTranslator({ x: '{n|Pasó|Pasaron} {n} {n|día|días} y {m} {m|vez|veces}' }, 'es');
    expect(inline('x', { n: 1, m: 2 })).toBe('Pasó 1 día y 2 veces');
    expect(inline('x', { n: '3', m: '1' })).toBe('Pasaron 3 días y 1 vez');
    // Un número con formato no es uno exacto.
    expect(inline('x', { n: '1,5', m: '1.000' })).toBe('Pasaron 1,5 días y 1.000 veces');
  });
  it('devuelve la clave si no existe', () => expect(t('no.existe')).toBe('no.existe'));
});

describe('i18n: detección de idioma', () => {
  it.each([
    [['ca-ES'], 'ca'],
    [['ca-ES-valencia'], 'ca'],
    [['es-MX', 'en'], 'es'],
    [['en-GB'], 'en'],
    [['fr-FR', 'es-ES'], 'es'],
    [['de-DE'], 'en'],
    [[], 'en'],
  ])('%j -> %s', (prefs, expected) => expect(detectLocale(prefs)).toBe(expected));
});
