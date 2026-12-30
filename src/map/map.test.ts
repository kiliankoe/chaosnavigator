import { expect, test } from "vitest";
import { parseBounds, parseLabels, parseLevels, parseSettings } from "./map";

test("reads the settings and the bounds", () => {
  const corners = [
    [-98.5, 126],
    [765, 420],
  ];
  const bounds = { left: -98.5, bottom: 126, right: 765, top: 420 };

  expect(parseBounds({ bounds: corners })).toEqual(bounds);
  expect(
    parseSettings({
      initial_bounds: corners,
      initial_level: 2,
      tile_server: "https://tiles.example.org",
    }),
  ).toEqual({
    tileServer: "https://tiles.example.org",
    initialLevel: 2,
    initialBounds: bounds,
  });
});

test("lists the levels open to everyone from the bottom up", () => {
  const level = {
    id: 1,
    title: "Level 2",

    on_top_of: null,
    access_restriction: null,
    base_altitude: 10.5,
  };

  expect(
    parseLevels([
      level,
      { ...level, id: 2, title: "Level 0", base_altitude: 0 },
      { ...level, id: 3, on_top_of: 2 },
      { ...level, id: 4, access_restriction: 47 },
      { ...level, id: 5, title: "Level 1", base_altitude: 7 },
      {
        ...level,
        id: 6,
        title: "Basement",

        base_altitude: -3.5,
      },
    ]),
  ).toEqual([
    { id: 6, title: "Basement" },
    { id: 2, title: "Level 0" },
    { id: 5, title: "Level 1" },
    { id: 1, title: "Level 2" },
  ]);
});

test("reads the labels, even next to a malformed location", () => {
  const hall = {
    id: 3,
    title: "Hall A1",
    label_override: "A1",
    effective_label_settings: { min_zoom: -10, max_zoom: 1.8, font_size: 24 },
    point: [2, 262.84, 230.82],
  };
  const label = {
    id: 3,
    level: 2,
    point: { x: 262.84, y: 230.82 },
    text: "A1",
    fontSize: 24,
    minZoom: -10,
    maxZoom: 1.8,
  };

  expect(
    parseLabels([
      { ...hall, id: 1, point: null },
      { ...hall, id: 2, effective_label_settings: null },
      hall,
      { ...hall, id: 4, label_override: null },
    ]),
  ).toEqual([label, { ...label, id: 4, text: "Hall A1" }]);
});
