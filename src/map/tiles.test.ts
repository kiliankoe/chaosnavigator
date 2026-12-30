import * as fc from "fast-check";
import { expect, test } from "vitest";
import { boundsOf, type Tile, tilesIn } from "./tiles";

test("places a tile above the origin, where y is negative", () => {
  expect(boundsOf({ zoom: 3, x: 2, y: -4 })).toEqual({
    left: 64,
    bottom: 96,
    right: 96,
    top: 128,
  });
});

const names = (tiles: Tile[]) =>
  tiles.map(({ zoom, x, y }) => `${zoom}/${x}/${y}`).sort();

test("finds exactly the tiles that show a part of the area", async () => {
  const index = fc.integer({ min: -5, max: 5 });
  const count = fc.integer({ min: 1, max: 4 });
  // At 0, the area ends where a tile does and must not reach the next one.
  const inset = fc.constantFrom(0, 0.1, 0.4);

  await fc.assert(
    fc.property(
      fc.integer({ min: -2, max: 5 }),
      fc.tuple(index, index),
      fc.tuple(count, count),
      fc.tuple(inset, inset, inset, inset),
      (zoom, [x, y], [columns, rows], insets) => {
        const tiles = Array.from({ length: columns * rows }, (_, i) => ({
          zoom,
          x: x + (i % columns),
          y: y + Math.floor(i / columns),
        }));
        const topLeft = boundsOf({ zoom, x, y });
        const bottomRight = boundsOf({
          zoom,
          x: x + columns - 1,
          y: y + rows - 1,
        });
        const [left, bottom, right, top] = insets.map(
          (part) => part * (topLeft.right - topLeft.left),
        ) as [number, number, number, number];
        const area = {
          left: topLeft.left + left,
          bottom: bottomRight.bottom + bottom,
          right: bottomRight.right - right,
          top: topLeft.top - top,
        };

        expect(names(tilesIn(area, zoom))).toEqual(names(tiles));
      },
    ),
  );
});
