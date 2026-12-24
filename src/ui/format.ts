// Formato de cifras y costes para la interfaz. Puro: recibe el traductor y el idioma.

import type { Cost } from '../engine';
import type { Translate } from '../i18n/t';

export type CostUnit =
  'once' | 'perDay' | 'perWeek' | 'perSample' | 'perPatientDay' | 'perIsolate' | 'perCase' | 'perStudy';

export function formatNumber(locale: string, n: number, digits = 0): string {
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(Number(n.toFixed(digits)) || 0);
}

/** Primera letra en mayúscula, para términos de frase que pasan a ser opciones de un desplegable. */
export const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** «a, b y c» en el idioma de la interfaz. */
export const listOf = (locale: string, items: readonly string[]): string =>
  new Intl.ListFormat(locale, { type: 'conjunction' }).format(items);

/** «1.500 € · 8 h a la semana», «Sin coste»... */
export function formatCost(t: Translate, locale: string, cost: Cost, unit: CostUnit = 'once'): string {
  const parts: string[] = [];
  if (cost.euros > 0) parts.push(t('ui.cost.euros', { value: formatNumber(locale, cost.euros) }));
  // Lo que no llega a una hora se entiende mejor en minutos.
  if (cost.hours > 0 && cost.hours < 1)
    parts.push(t('ui.cost.minutes', { value: formatNumber(locale, cost.hours * 60) }));
  else if (cost.hours > 0)
    parts.push(t('ui.cost.hours', { value: formatNumber(locale, cost.hours, cost.hours % 1 ? 1 : 0) }));
  if (parts.length === 0) return t('ui.cost.free');
  return parts.join(' · ') + (unit === 'once' ? '' : t(`ui.cost.unit.${unit}`));
}

/** Etiqueta legible de una palanca suspendida ('bundle:cvc' → «paquete de medidas: catéter venoso central»). */
export function leverLabel(t: Translate, lever: string): string {
  const [base, sub] = lever.split(':');
  if (base === 'bundle' && sub) return `${t('ui.levers.bundle')}: ${t(`ui.actions.bundle.${sub}`)}`;
  return t(`ui.levers.${base}`);
}
