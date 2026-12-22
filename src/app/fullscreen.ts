// Pantalla completa: en el móvil, la barra del navegador se come casi un centímetro de planta.
// Instalado como aplicación ya se abre así (el manifiesto pide `fullscreen`); esto es para el navegador.

import { signal } from '@preact/signals';

export const fullscreen = signal(false);

/** iPhone no deja poner la página entera a pantalla completa: allí el botón no se ofrece. */
export function canFullscreen(): boolean {
  return typeof document !== 'undefined' && document.fullscreenEnabled === true;
}

export async function toggleFullscreen(): Promise<void> {
  // Se da por hecho y luego se corrige: si el navegador se niega, el interruptor vuelve a su sitio.
  fullscreen.value = !fullscreen.value;
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
  } catch {
    // El navegador puede negarse (permisos, iframe): se queda como estaba.
  }
  fullscreen.value = document.fullscreenElement !== null;
}

export function initFullscreen(): void {
  if (typeof document === 'undefined') return;
  fullscreen.value = document.fullscreenElement !== null;
  document.addEventListener('fullscreenchange', () => {
    fullscreen.value = document.fullscreenElement !== null;
  });
}
