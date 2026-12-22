// Lo que comparten la portada y la partida al hablar con Godot.

import { t } from '../../app/i18n';
import { graphics } from '../../app/settings';

/** Rótulos de la calle: los escribe la web para que sigan el idioma de la partida. */
const SIGNS = ['hospital', 'er', 'hygiene', 'vaccination', 'press', 'health', 'flu', 'closed', 'thanks'];

export function signWords(): Record<string, string> {
  return Object.fromEntries(SIGNS.map((k) => [k, t(`ui.exterior.sign.${k}`)]));
}

/** Menos gente y coches en la calle, y sombras más sencillas. */
export function isLite(): boolean {
  const small = window.innerWidth < 768 || matchMedia('(pointer: coarse)').matches;
  return graphics.value === 'low' || (graphics.value === 'auto' && small);
}
