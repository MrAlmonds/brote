// Formato de cifras y costes para la interfaz. Puro: recibe el traductor y el idioma.

import type { Cost } from '../engine';
import type { Translate } from '../i18n';

export type CostUnit =
  'once' | 'perDay' | 'perWeek' | 'perSample' | 'perPatientDay' | 'perIsolate' | 'perCase';

export function formatNumber(locale: string, n: number, digits = 0): string {
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(Number(n.toFixed(digits)) || 0);
}

/** Primera letra en mayúscula, para términos de frase que pasan a ser opciones de un desplegable. */
export const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** «1.500 € · 8 h a la semana», «Sin coste»... */
export function formatCost(t: Translate, locale: string, cost: Cost, unit: CostUnit = 'once'): string {
  const parts: string[] = [];
  if (cost.euros > 0) parts.push(t('ui.cost.euros', { value: formatNumber(locale, cost.euros) }));
  if (cost.hours > 0)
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
