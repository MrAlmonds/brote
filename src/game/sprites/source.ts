// Origen de las texturas. La escena solo conoce claves ('bed', 'staff-nurse-0-n-down-1'...):
// para usar un tileset CC0 o arte encargado basta con otra implementación de SpriteSource.

import { buildCatalog } from './defs';
import { rasterize, type RasterImage } from './raster';

export interface SpriteSource {
  images(): RasterImage[];
}

/** Fase 1: sprites generados por código a partir de matrices de píxeles. */
export class ProceduralSprites implements SpriteSource {
  images(): RasterImage[] {
    return Object.entries(buildCatalog()).map(([key, sprite]) => rasterize(key, sprite));
  }
}
