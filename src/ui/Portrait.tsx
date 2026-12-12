import { portraitUrl } from '../game/view3d/portraits';

/** Retrato 3D de un personaje (busto dibujado con los modelos de la planta). Decorativo. */
export function Portrait({ id, size = 64 }: { id: string; size?: number }) {
  const url = portraitUrl(id);
  return (
    <span class="portrait" style={{ width: `${size}px`, height: `${size}px` }} aria-hidden="true">
      {url && <img src={url} alt="" width={size} height={size} draggable={false} />}
    </span>
  );
}
