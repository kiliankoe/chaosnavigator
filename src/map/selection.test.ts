import { expect, test } from "vitest";
import type { Level, Place } from "./map";
import { findPlace, select, slugAt } from "./selection";

const levels: Level[] = [
  {
    id: 210,
    title: "Ground",
    name: "0",
    index: "0",
    includes: [],
    isRestricted: false,
  },
  {
    id: 213,
    title: "Between",
    name: "Z",
    index: "0.5",
    includes: [214],
    isRestricted: false,
  },
];

function place(id: number, slug: string, overrides: Partial<Place> = {}) {
  return {
    id,
    slug,
    title: slug,
    subtitle: "",
    keywords: "",
    position: { level: 213, point: { x: 1, y: 2 } },
    bounds: { left: 0, bottom: 1, right: 2, top: 3 },
    label: null,
    members: [],
    ...overrides,
  } satisfies Place;
}

test("names a point by the index of its level, in centimeters", () => {
  const position = { level: 213, point: { x: 292.254, y: -181.756 } };

  expect(slugAt(position, levels)).toBe("c:0.5:292.25:-181.76");
});

test("prefers the slug of a place, then its ID, then an old name", () => {
  const byName = place(1, "by-name", { keywords: "Halle a:1034 a:7 old" });
  const byId = place(1034, "by-id", { keywords: "a:7" });
  const bySlug = place(3, "a:7");
  const places = [byName, byId, bySlug];

  expect(findPlace("a:7", places)).toBe(bySlug);
  expect(findPlace("a:1034", places)).toBe(byId);
  expect(findPlace("old", places)).toBe(byName);
  // Only a part of an old name.
  expect(findPlace("hall", places)).toBeUndefined();
});

test("selects a place with its position and bounds", () => {
  const heaven = place(1, "heaven");

  expect(select("heaven", [heaven], levels)).toEqual({
    slug: "heaven",
    position: heaven.position,
    bounds: heaven.bounds,
  });
});

test("selects a place on stairs on the level that shows them", () => {
  const stairs = place(1, "stairs", {
    position: { level: 214, point: { x: 1, y: 2 } },
  });

  expect(select("stairs", [stairs], levels)?.position.level).toBe(213);
});

test("selects a point, even if it ends in the ID of a place", () => {
  expect(select("c:0.5:-12.3:45", [place(45, "heaven")], levels)).toEqual({
    slug: "c:0.5:-12.3:45",
    position: { level: 213, point: { x: -12.3, y: 45 } },
    bounds: null,
  });
});

test.each([
  ["an unknown place", "nowhere"],
  ["a place without a position", "group"],
  ["a point on an unknown level", "c:7:1:2"],
  ["a point without numbers", "c:0:1.2.3:2"],
])("selects nothing for %s", (_, slug) => {
  const places = [place(1, "group", { position: null })];

  expect(select(slug, places, levels)).toBeNull();
});
