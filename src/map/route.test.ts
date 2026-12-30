import { expect, test } from "vitest";
import type { Level, Position } from "./map";
import { linesOn, parseRoute } from "./route";

const position = (level: number, x: number, y: number): Position => ({
  level,
  point: { x, y },
});

const level = (id: number, includes: number[]): Level => ({
  id,
  title: "",
  name: "",
  index: "",
  includes,
  isRestricted: false,
});

test("reads the path with the level of every item, and a step per text", () => {
  const route = parseRoute({
    request: { origin: 867, destination: 12 },
    result: {
      origin: { id: 867, title: "access" },
      destination: { id: 12, title: "fork" },
      summary: "7 min 5 s (417 m)",
      items: [
        {
          coordinates: [174.47, 300.99, 1.82],
          level: { id: 2, on_top_of: null },
          descriptions: [],
        },
        {
          coordinates: [193.52, 296.25, 1.82],
          level: null,
          descriptions: [
            ["more_vert", "Go to Central Entrance Atrium."],
            ["arrow_downward", "Go down the stairs."],
          ],
        },
        {
          coordinates: [227.56, 315.05, 0.0],
          level: { id: 419, on_top_of: 2 },
          descriptions: [],
        },
        {
          coordinates: [230.5, 318.25, 0.0],
          level: null,
          descriptions: [["done", "You have arrived."]],
        },
      ],
    },
  });

  const turn = position(2, 193.52, 296.25);
  const end = position(419, 230.5, 318.25);
  expect(route).toEqual({
    origin: "access",
    destination: "fork",
    summary: "7 min 5 s (417 m)",
    path: [
      position(2, 174.47, 300.99),
      turn,
      position(419, 227.56, 315.05),
      end,
    ],
    steps: [
      { text: "Go to Central Entrance Atrium.", position: turn },
      { text: "Go down the stairs.", position: turn },
      { text: "You have arrived.", position: end },
    ],
  });
});

test("says why there is no route", () => {
  const answer = { request: {}, error: "No route found." };

  expect(parseRoute(answer)).toEqual({ error: "No route found." });
});

test("throws for an answer with neither a route nor an error", () => {
  expect(() => parseRoute({ request: {} })).toThrow();
});

test("tells which lines belong to a level, and leaves out empty ones", () => {
  const path = [
    position(2, 0, 0),
    position(2, 5, 0),
    position(2, 5, 9),
    // The same point on another level.
    position(419, 5, 9),
    position(419, 8, 9),
    position(7, 8, 4),
    position(7, 1, 4),
  ];
  const isOnLevel = (shown: Level) =>
    linesOn(shown, path).map((line) => line.isOnLevel);

  expect(linesOn(level(2, [419]), path)).toEqual([
    { from: { x: 0, y: 0 }, to: { x: 5, y: 0 }, isOnLevel: true },
    { from: { x: 5, y: 0 }, to: { x: 5, y: 9 }, isOnLevel: true },
    { from: { x: 5, y: 9 }, to: { x: 8, y: 9 }, isOnLevel: true },
    { from: { x: 8, y: 9 }, to: { x: 8, y: 4 }, isOnLevel: true },
    { from: { x: 8, y: 4 }, to: { x: 1, y: 4 }, isOnLevel: false },
  ]);
  expect(isOnLevel(level(7, []))).toEqual([false, false, false, true, true]);
});
