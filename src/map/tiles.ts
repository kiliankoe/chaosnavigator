import type { Bounds } from "./map";

/** An image of 256 × 256 pixels. At zoom z, 2^z pixels show a meter. */
export type Tile = { zoom: number; x: number; y: number };

export const TILE_PIXELS = 256;

/** The length of a tile's side in meters. */
export function tileLength(zoom: number): number {
  return TILE_PIXELS / 2 ** zoom;
}

/** `y` grows downwards for tiles, so it is negative above the origin. */
export function boundsOf({ zoom, x, y }: Tile): Bounds {
  const length = tileLength(zoom);
  return {
    left: x * length,
    bottom: (-y - 1) * length,
    right: (x + 1) * length,
    top: -y * length,
  };
}

/** The tiles of a zoom that show a part of the area. */
export function tilesIn(area: Bounds, zoom: number): Tile[] {
  const length = tileLength(zoom);
  const tiles: Tile[] = [];
  for (let y = Math.floor(-area.top / length); -y * length > area.bottom; y++) {
    for (let x = Math.floor(area.left / length); x * length < area.right; x++) {
      tiles.push({ zoom, x, y });
    }
  }
  return tiles;
}
