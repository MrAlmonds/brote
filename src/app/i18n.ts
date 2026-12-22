// Idioma de la interfaz. Solo se descarga el diccionario que se está usando: los otros dos se piden al
// cambiar de idioma (son ~130 KB cada uno, y en el móvil eso es media carga).

import { computed, effect, signal } from '@preact/signals';
import { createTranslator, detectLocale, isLocale, type Dict, type Locale, type Params } from '../i18n/t';
import { loadJSON, saveJSON } from './storage';

const SETTINGS_KEY = 'locale';

/** Un fichero por idioma: Vite los separa del paquete principal. */
const LOADERS: Record<Locale, () => Promise<{ default: Dict }>> = {
  ca: () => import('../i18n/ca.json'),
  es: () => import('../i18n/es.json'),
  en: () => import('../i18n/en.json'),
};

function initialLocale(): Locale {
  const saved = loadJSON<unknown>(SETTINGS_KEY, null);
  if (isLocale(saved)) return saved;
  return detectLocale(navigator.languages?.length ? navigator.languages : [navigator.language]);
}

export const locale = signal<Locale>(initialLocale());

const loaded = signal<Partial<Record<Locale, Dict>>>({});

/** Mientras no esté el diccionario, `t()` devuelve la clave: se espera a cargarlo antes de pintar. */
const EMPTY: Dict = {};

const translator = computed(() => createTranslator(loaded.value[locale.value] ?? EMPTY, locale.value));

/** Escenario en curso: sus textos (`scenarios.<id>.*`) rellenan {unit}, {pathogen} y {site} en todas las cadenas. */
export const activeScenario = signal('uci-kpc');

/** Traduce una clave. Dentro de un componente, leer el signal hace que se re-renderice al cambiar de idioma. */
export function t(key: string, params?: Params): string {
  const tr = translator.value;
  const id = activeScenario.value;
  return tr(key, {
    unit: tr(`scenarios.${id}.unit`),
    pathogen: tr(`scenarios.${id}.pathogen`),
    site: tr(`scenarios.${id}.site`),
    ...params,
  });
}

/** Descarga un diccionario (una sola vez). Si falla la red, se queda el idioma que hubiera. */
export async function loadLocale(next: Locale): Promise<boolean> {
  if (loaded.value[next]) return true;
  try {
    const mod = await LOADERS[next]();
    loaded.value = { ...loaded.value, [next]: mod.default };
    return true;
  } catch {
    return false;
  }
}

/** Deja listo el idioma inicial antes del primer pintado. */
export const ready: Promise<boolean> = loadLocale(locale.value);

export async function setLocale(next: Locale): Promise<void> {
  if (await loadLocale(next)) locale.value = next;
}

effect(() => {
  saveJSON(SETTINGS_KEY, locale.value);
  document.documentElement.lang = locale.value;
});
