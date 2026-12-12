/**
 * Los atajos del juego (espacio, 1–3, C, Esc) no se aplican si el usuario está escribiendo o usando
 * un control (el espacio pulsaría el botón *y* pausaría), ni con un diálogo modal o el tutorial abierto.
 */
export function shortcutsBlocked(e: KeyboardEvent | undefined): boolean {
  const el = (e?.target ?? document.activeElement) as HTMLElement | null;
  if (el && el.closest?.('input, select, textarea, button, a, [contenteditable="true"]')) return true;
  return document.querySelector('[aria-modal="true"], .tutorial-balloon') !== null;
}

export const prefersReducedMotion = (): boolean =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
