/** Retratos dibujados con los modelos del juego (tools/retratos.cjs). */
const FACES = import.meta.glob<string>('../assets/retratos/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});

/** Retrato de un personaje: un busto con la misma cabeza que en la planta. Decorativo. */
export function Portrait({ id, size = 64 }: { id: string; size?: number }) {
  const url = FACES[`../assets/retratos/${id}.webp`];
  return (
    <span class="portrait" style={{ width: `${size}px`, height: `${size}px` }} aria-hidden="true">
      {url && <img src={url} alt="" width={size} height={size} draggable={false} />}
    </span>
  );
}
