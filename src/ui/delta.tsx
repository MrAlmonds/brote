import { useEffect, useRef, useState } from 'preact/hooks';

const SHOWN_MS = 2600;

/** Lo que acaba de subir o bajar un marcador, si el cambio llega a `min`. Lo que cambia mientras se ve, se suma. */
export function useDelta(value: number, min: number): number {
  const base = useRef(value);
  const now = useRef(value);
  const timer = useRef(0);
  const [delta, setDelta] = useState(0);
  now.current = value;
  useEffect(() => {
    const change = value - base.current;
    if (Math.abs(change) < min) return;
    setDelta(change);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      base.current = now.current;
      setDelta(0);
    }, SHOWN_MS);
  }, [value]);
  useEffect(() => () => clearTimeout(timer.current), []);
  return delta;
}

/** Etiqueta con el cambio. Es un adorno: la cifra nueva ya está en el marcador. */
export function Delta({ value, text }: { value: number; text: string }) {
  if (!value) return null;
  return (
    <span class={`delta ${value > 0 ? 'delta-up' : 'delta-down'}`} aria-hidden="true">
      {value > 0 ? '+' : '−'}
      {text}
    </span>
  );
}
