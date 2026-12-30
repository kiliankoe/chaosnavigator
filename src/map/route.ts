import { z } from "zod";
import type { Level, Position } from "./map";
import { isOn, type Selection, slugAt } from "./selection";

export type Step = { text: string; position: Position };

export type Route = {
  origin: string;
  destination: string;
  /** Duration and distance. */
  summary: string;
  path: Position[];
  steps: Step[];
};

const titleSchema = z.object({ title: z.string() });

const routeSchema = z.object({
  origin: titleSchema,
  destination: titleSchema,
  summary: z.string(),
  items: z.array(
    z.object({
      coordinates: z.tuple([z.number(), z.number()]).rest(z.number()),
      /** Only given where it changes. */
      level: z.object({ id: z.number() }).nullish(),
      descriptions: z.array(z.tuple([z.string(), z.string()])),
    }),
  ),
});

/** Reads `/routing/route/`. The error says why there is no route. */
export function parseRoute(document: unknown): Route | { error: string } {
  const answer = z
    .union([
      z.object({ result: routeSchema }),
      z.object({ error: z.string().min(1) }),
    ])
    .parse(document);
  if ("error" in answer) return answer;

  const { origin, destination, summary, items } = answer.result;
  let level = items[0]?.level?.id;
  if (level === undefined) throw new Error("The route starts on no level");
  const path: Position[] = [];
  const steps: Step[] = [];
  for (const { coordinates, level: next, descriptions } of items) {
    level = next?.id ?? level;
    const [x, y] = coordinates;
    const position = { level, point: { x, y } };
    path.push(position);
    for (const [, text] of descriptions) steps.push({ text, position });
  }
  return {
    origin: origin.title,
    destination: destination.title,
    summary,
    path,
    steps,
  };
}

/** The lines of a path. One between two levels, such as stairs, is on both. */
export function linesOn(level: Level, path: Position[]) {
  return path.slice(1).flatMap((end, index) => {
    const start = path[index];
    if (!start) return [];
    const { point: from } = start;
    const { point: to } = end;
    if (from.x === to.x && from.y === to.y) return [];
    const isOnLevel = isOn(level, start.level) || isOn(level, end.level);
    return [{ from, to, isOnLevel }];
  });
}

/** Levels on top of others cannot be shown by themselves. */
const shownLevelOf = ({ level }: Position, levels: Level[]) =>
  levels.find((candidate) => isOn(candidate, level))?.id ?? level;

/** The point where a route ends, which is a door for most places. */
export function endOf({ path }: Route, levels: Level[]): Selection | null {
  const end = path.at(-1);
  return end
    ? {
        slug: slugAt(end, levels),
        position: { ...end, level: shownLevelOf(end, levels) },
        bounds: null,
      }
    : null;
}

/** One of the steps, or else the whole route on the level where it starts. */
export function partOf(
  { path, steps }: Route,
  name: string,
  step: string | undefined,
  levels: Level[],
): Selection | null {
  const position = step ? steps[Number(step)]?.position : undefined;
  if (position) {
    return {
      slug: `${name}#${step}`,
      position: { ...position, level: shownLevelOf(position, levels) },
      bounds: null,
    };
  }
  const start = path[0];
  if (!start) return null;
  const xs = path.map(({ point }) => point.x);
  const ys = path.map(({ point }) => point.y);
  const bounds = {
    left: Math.min(...xs),
    right: Math.max(...xs),
    bottom: Math.min(...ys),
    top: Math.max(...ys),
  };
  const point = {
    x: (bounds.left + bounds.right) / 2,
    y: (bounds.bottom + bounds.top) / 2,
  };
  return {
    slug: name,
    position: { level: shownLevelOf(start, levels), point },
    bounds,
  };
}
