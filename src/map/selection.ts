import type { Bounds, Level, Place, Position } from "./map";

/** A place or point that the map shows a marker for. */
export type Selection = {
  slug: string;
  position: Position;
  /** Null for points. */
  bounds: Bounds | null;
};

/** Whether something with a level's ID is shown on this level. */
export function isOn({ id, includes }: Level, level: number | undefined) {
  return level !== undefined && (level === id || includes.includes(level));
}

/** c3nav's name for a point, which also works in links to its website. */
export function slugAt({ level, point }: Position, levels: Level[]) {
  const index = levels.find(({ id }) => id === level)?.index;
  return `c:${index}:${point.x.toFixed(2)}:${point.y.toFixed(2)}`;
}

export const isPoint = (slug: string) => slug.startsWith("c:");

export function findPlace(slug: string, places: Place[]): Place | undefined {
  // Links can also hold an ID, such as "a:1034".
  const id = Number(slug.replace(/^\w+:/, ""));
  return (
    places.find((place) => place.slug === slug) ??
    places.find((place) => place.id === id) ??
    // Names that c3nav redirects from.
    places.find(({ keywords }) => keywords.split(/\s+/).includes(slug))
  );
}

/** Null if the place is not known or has no position. */
export function select(
  slug: string,
  places: Place[],
  levels: Level[],
): Selection | null {
  const [, index, x, y] =
    /^c:([^:]+):(-?\d+(?:\.\d+)?):(-?\d+(?:\.\d+)?)$/.exec(slug) ?? [];
  if (index !== undefined) {
    const level = levels.find((candidate) => candidate.index === index);
    const point = { x: Number(x), y: Number(y) };
    return level
      ? { slug, position: { level: level.id, point }, bounds: null }
      : null;
  }
  const place = findPlace(slug, places);
  const level = levels.find((candidate) =>
    isOn(candidate, place?.position?.level),
  );
  return place?.position && level
    ? {
        slug,
        position: { level: level.id, point: place.position.point },
        bounds: place.bounds,
      }
    : null;
}
