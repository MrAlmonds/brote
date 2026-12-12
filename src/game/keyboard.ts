/**
 * Los atajos del juego (espacio, 1–3, C, Esc) no se aplican si el usuario está escribiendo o usando
 * un control (el espacio pulsaría el botón *y* pausaría), ni con un diálogo modal o el tutorial abierto.
 */
export function shortcutsBlocked(e: KeyboardEvent | undefined): boolean {
  const el = (e?.target ?? document.activeElement) as HTMLElement | null;
  if (el?.closest?.('input, select, textarea, [contenteditable="true"]')) return true;
  // Con un botón enfocado solo se reservan las teclas que lo pulsan: tras un clic siguen yendo 1–3, C…
  if ((!e || e.key === ' ' || e.key === 'Enter') && el?.closest?.('button, a, summary')) return true;
  return document.querySelector('[aria-modal="true"], .tutorial-balloon') !== null;
}

export const prefersReducedMotion = (): boolean =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
