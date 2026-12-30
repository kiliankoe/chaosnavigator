import { z } from "zod";
import { listOf } from "@/schedule/lists";

/** Meters in c3nav's own grid. `y` grows upwards. */
export type Point = { x: number; y: number };

export type Bounds = {
  left: number;
  bottom: number;
  right: number;
  top: number;
};

export type MapSettings = {
  tileServer: string;
  initialLevel: number;
  initialBounds: Bounds;
};

export type Level = { id: number; title: string };

/**
 * Shown from `minZoom` on. From `maxZoom` on, it gives way to other labels.
 * At zoom z, a meter is 2^z points long.
 */
export type Label = {
  id: number;
  level: number;
  point: Point;
  text: string;
  fontSize: number;
  minZoom: number;
  maxZoom: number;
};

const corner = z.tuple([z.number(), z.number()]);
const boundsSchema = z.tuple([corner, corner]).transform(
  ([[left, bottom], [right, top]]): Bounds => ({
    left,
    bottom,
    right,
    top,
  }),
);

/** Reads `/map/settings/`. */
export function parseSettings(document: unknown): MapSettings {
  const settings = z
    .object({
      tile_server: z.string(),
      initial_level: z.number(),
      initial_bounds: boundsSchema,
    })
    .parse(document);
  return {
    tileServer: settings.tile_server,
    initialLevel: settings.initial_level,
    initialBounds: settings.initial_bounds,
  };
}

/** Reads `/map/bounds/`. */
export function parseBounds(document: unknown): Bounds {
  return z.object({ bounds: boundsSchema }).parse(document).bounds;
}

/**
 * Reads `/mapdata/levels/`, from the bottom up. Leaves out levels that only add
 * to the one below them, and those that are not open to everyone.
 */
export function parseLevels(document: unknown): Level[] {
  return z
    .array(
      z.object({
        id: z.number(),
        title: z.string(),
        on_top_of: z.number().nullable(),
        access_restriction: z.number().nullable(),
        base_altitude: z.number(),
      }),
    )
    .parse(document)
    .filter((level) => !level.on_top_of && !level.access_restriction)
    .sort((a, b) => a.base_altitude - b.base_altitude)
    .map(({ id, title }) => ({ id, title }));
}

const labelSchema = z
  .object({
    id: z.number(),
    title: z.string(),
    label_override: z.string().nullish(),
    effective_label_settings: z.object({
      min_zoom: z.number(),
      max_zoom: z.number(),
      font_size: z.number(),
    }),
    point: z.tuple([z.number(), z.number(), z.number()]),
  })
  .transform(
    ({
      id,
      title,
      label_override,
      effective_label_settings: settings,
      point: [level, x, y],
    }): Label => ({
      id,
      level,
      point: { x, y },
      text: label_override || title,
      fontSize: settings.font_size,
      minZoom: settings.min_zoom,
      maxZoom: settings.max_zoom,
    }),
  );

/** Reads `/map/locations/`. Leaves out locations without a label. */
export function parseLabels(document: unknown): Label[] {
  // An error page must not replace the stored labels.
  return listOf(labelSchema).parse(z.array(z.unknown()).parse(document));
}
