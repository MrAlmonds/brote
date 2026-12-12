import { useEffect, useRef } from 'preact/hooks';
import { PORTRAIT_LOOKS, portraitSprite } from '../game/sprites/portraits';
import { rasterize } from '../game/sprites/raster';

/** Retrato pixel art de un personaje, dibujado en un canvas y escalado sin suavizado. */
export function Portrait({ id, size = 64 }: { id: string; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const look = PORTRAIT_LOOKS[id];
    const ctx = ref.current?.getContext('2d');
    if (!look || !ctx) return;
    const img = rasterize(`portrait-${id}`, portraitSprite(look));
    ctx.clearRect(0, 0, img.w, img.h);
    ctx.putImageData(new ImageData(new Uint8ClampedArray(img.data), img.w, img.h), 0, 0);
  }, [id]);
  return (
    <canvas
      ref={ref}
      class="portrait"
      width={16}
      height={16}
      style={{ width: `${size}px`, height: `${size}px` }}
      aria-hidden="true"
    />
  );
}
