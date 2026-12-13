import { computed, effect, signal } from '@preact/signals';
import { createTranslator, detectLocale, dictionaries, isLocale, type Locale, type Params } from '../i18n';
import { loadJSON, saveJSON } from './storage';

const SETTINGS_KEY = 'locale';

function initialLocale(): Locale {
  const saved = loadJSON<unknown>(SETTINGS_KEY, null);
  if (isLocale(saved)) return saved;
  return detectLocale(navigator.languages?.length ? navigator.languages : [navigator.language]);
}

export const locale = signal<Locale>(initialLocale());

const translator = computed(() => createTranslator(dictionaries[locale.value], locale.value));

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

export function setLocale(next: Locale): void {
  locale.value = next;
}

effect(() => {
  saveJSON(SETTINGS_KEY, locale.value);
  document.documentElement.lang = locale.value;
});
