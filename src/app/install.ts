// Instalar el juego en el aparato y jugar sin conexión: registra el trabajador de servicio (solo en la web
// publicada) y guarda el aviso del navegador para ofrecer el botón «Instalar» cuando toque.

import { signal } from '@preact/signals';

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const offer = signal<InstallPrompt | null>(null);

const standalone = (): boolean =>
  matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** En iPhone y iPad no hay aviso: se instala desde el menú de compartir. */
const isIos = (): boolean =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);

/** Cómo se puede instalar aquí: con un botón, a mano o de ninguna forma. */
export function installMode(): 'button' | 'manual' | null {
  if (standalone()) return null;
  if (offer.value) return 'button';
  return isIos() ? 'manual' : null;
}

export async function install(): Promise<void> {
  const o = offer.value;
  if (!o) return;
  await o.prompt();
  await o.userChoice;
  offer.value = null;
}

export function initInstall(): void {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    offer.value = e as InstallPrompt;
  });
  window.addEventListener('appinstalled', () => (offer.value = null));
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  // Con la página ya cargada, para no competir con lo que se está viendo.
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .catch((err: unknown) => console.warn('NOSO: sin modo sin conexión', err));
  });
}
