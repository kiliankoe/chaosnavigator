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

/** A named strip of the grid, in meters. */
export type Strip = { from: number; to: number; name: string };

/** From left to right, and from the bottom up. */
export type Grid = { columns: Strip[]; rows: Strip[] };

export type MapSettings = {
  tileServer: string;
  initialLevel: number;
  initialBounds: Bounds;
  grid: Grid | null;
};

export type Level = {
  id: number;
  title: string;
  /** Short enough for a button, such as "0" or "Z". */
  name: string;
  /** How c3nav names it in coordinates such as "c:0.5:12:34". */
  index: string;
  /** IDs of the levels that are drawn on top, such as stairs. */
  includes: number[];
  /** Its tiles need a permission, which guests get as well. */
  isRestricted: boolean;
};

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

export type Position = { level: number; point: Point };

export type Place = {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  /** Other names, and the GUID that c3nav shares with the schedule. */
  keywords: string;
  /** Null for groups of places. */
  position: Position | null;
  bounds: Bounds | null;
  label: Label | null;
  /** IDs of the places in a group. */
  members: number[];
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

const gridSchema = z
  .object({
    cols: z.array(z.number()),
    rows: z.array(z.number()),
    invert_x: z.boolean(),
    invert_y: z.boolean(),
    swap_axes: z.boolean(),
  })
  .transform(({ cols, rows, invert_x, invert_y, swap_axes }): Grid => {
    const stripsOf = (
      lines: number[],
      isInverted: boolean,
      hasLetters: boolean,
    ) =>
      lines.slice(1).map((to, index): Strip => {
        const position = isInverted ? lines.length - 1 - index : index + 1;
        return {
          from: lines[index] ?? to,
          to,
          name: hasLetters
            ? String.fromCharCode(64 + position)
            : String(position),
        };
      });
    return {
      columns: stripsOf(cols, invert_x, !swap_axes),
      rows: stripsOf(rows, invert_y, swap_axes),
    };
  });

/** Reads `/map/settings/`. */
export function parseSettings(document: unknown): MapSettings {
  const settings = z
    .object({
      tile_server: z.string(),
      initial_level: z.number(),
      initial_bounds: boundsSchema,
      grid: gridSchema.nullable(),
    })
    .parse(document);
  return {
    tileServer: settings.tile_server,
    initialLevel: settings.initial_level,
    initialBounds: settings.initial_bounds,
    grid: settings.grid,
  };
}

/** Reads `/map/bounds/`. */
export function parseBounds(document: unknown): Bounds {
  return z.object({ bounds: boundsSchema }).parse(document).bounds;
}

/**
 * Reads `/mapdata/levels/`, from the bottom up. Leaves out levels that only add
 * to the one below them.
 */
export function parseLevels(document: unknown): Level[] {
  const levels = z
    .array(
      z.object({
        id: z.number(),
        title: z.string(),
        short_label: z.string(),
        level_index: z.string(),
        on_top_of: z.number().nullable(),
        access_restriction: z.number().nullable(),
        base_altitude: z.number(),
      }),
    )
    .parse(document);
  return levels
    .filter((level) => !level.on_top_of)
    .sort((a, b) => a.base_altitude - b.base_altitude)
    .map(({ id, title, short_label, level_index, access_restriction }) => ({
      id,
      title,
      name: short_label,
      index: level_index,
      includes: levels.flatMap((level) =>
        level.on_top_of === id ? [level.id] : [],
      ),
      isRestricted: access_restriction !== null,
    }));
}

const placeSchema = z
  .object({
    id: z.number(),
    effective_slug: z.string(),
    title: z.string(),
    subtitle: z.string(),
    add_search: z.string(),
    point: z.tuple([z.number(), z.number(), z.number()]).nullish(),
    bounds: boundsSchema.nullish(),
    locations: listOf(z.number()),
    label_override: z.string().nullish(),
    effective_label_settings: z
      .object({
        min_zoom: z.number(),
        max_zoom: z.number(),
        font_size: z.number(),
      })
      .nullish(),
  })
  .transform((place): Place => {
    const { id, title, effective_label_settings: settings } = place;
    const [level, x, y] = place.point ?? [];
    const position =
      level !== undefined && x !== undefined && y !== undefined
        ? { level, point: { x, y } }
        : null;
    return {
      id,
      slug: place.effective_slug,
      title,
      subtitle: place.subtitle,
      keywords: place.add_search,
      members: place.locations,
      position,
      bounds: place.bounds ?? null,
      label:
        position && settings
          ? {
              id,
              ...position,
              text: place.label_override || title,
              fontSize: settings.font_size,
              minZoom: settings.min_zoom,
              maxZoom: settings.max_zoom,
            }
          : null,
    };
  });

/** Reads `/map/locations/`. */
export function parsePlaces(document: unknown): Place[] {
  // An error page must not replace the stored places.
  return listOf(placeSchema).parse(z.array(z.unknown()).parse(document));
}
