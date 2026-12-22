// Traductor puro (sin DOM): funciona en el navegador, en Node y en los tests.
//
// Formato de los diccionarios:
//   - claves jerárquicas: { "ui": { "speed": { "pause": "Pausa" } } } -> "ui.speed.pause"
//   - interpolación: "Día {day}" con params { day: 3 }
//   - concordancia dentro de una frase: "{days} {days|día|días}" elige la palabra según el número
//   - plurales: un objeto cuyas claves son categorías de Intl.PluralRules
//     ({ "one": "{count} día", "other": "{count} días" }); se elige con params.count.

export const LOCALES = ['ca', 'es', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';

export type Dict = { [key: string]: string | Dict };
export type Params = Record<string, string | number>;
export type Translate = (key: string, params?: Params) => string;

const PLURAL_CATEGORIES = new Set(['zero', 'one', 'two', 'few', 'many', 'other']);

/** Un nodo es plural si todas sus claves son categorías de plural e incluye "other". */
export function isPluralNode(node: Dict): boolean {
  const keys = Object.keys(node);
  return keys.length > 0 && 'other' in node && keys.every((k) => PLURAL_CATEGORIES.has(k));
}

function lookup(dict: Dict, key: string): string | Dict | undefined {
  let node: string | Dict | undefined = dict;
  for (const part of key.split('.')) {
    if (node === undefined || typeof node === 'string') return undefined;
    node = node[part];
  }
  return node;
}

function interpolate(template: string, params: Params | undefined, rules: Intl.PluralRules): string {
  if (!params) return template;
  return template.replace(
    /\{(\w+)(?:\|([^|{}]*)\|([^|{}]*))?\}/g,
    (match, name: string, one: string | undefined, other: string | undefined) => {
      const value = params[name];
      if (value === undefined) return match;
      if (one === undefined || other === undefined) return String(value);
      // Un número ya con formato ("1.000", "1,5") no es exactamente uno: va en plural.
      const n = typeof value === 'number' ? value : /^\d+$/.test(value) ? Number(value) : NaN;
      return rules.select(n) === 'one' ? one : other;
    },
  );
}

export function createTranslator(dict: Dict, locale: Locale): Translate {
  const rules = new Intl.PluralRules(locale);
  return (key, params) => {
    const node = lookup(dict, key);
    if (typeof node === 'string') return interpolate(node, params, rules);
    if (node && isPluralNode(node) && typeof params?.count === 'number') {
      const form = node[rules.select(params.count)] ?? node.other;
      if (typeof form === 'string') return interpolate(form, params, rules);
    }
    // Clave inexistente: se muestra la propia clave para que el fallo sea visible.
    return key;
  };
}

/**
 * Elige el idioma a partir de las preferencias del navegador:
 * ca/es/en si coinciden con el prefijo (p. ej. "ca-ES-valencia" -> ca); si no, inglés.
 */
export function detectLocale(preferred: readonly string[]): Locale {
  for (const tag of preferred) {
    const base = tag.toLowerCase().split(/[-_]/)[0];
    const match = LOCALES.find((l) => l === base);
    if (match) return match;
  }
  return DEFAULT_LOCALE;
}

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}
