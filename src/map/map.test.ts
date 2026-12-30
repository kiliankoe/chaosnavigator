import { expect, test } from "vitest";
import { parseBounds, parseLevels, parsePlaces, parseSettings } from "./map";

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
      grid: null,
    }),
  ).toEqual({
    tileServer: "https://tiles.example.org",
    initialLevel: 2,
    initialBounds: bounds,
    grid: null,
  });
});

test("names the strips of the grid", () => {
  const gridOf = (axes: object) =>
    parseSettings({
      initial_bounds: [
        [0, 0],
        [1, 1],
      ],
      initial_level: 2,
      tile_server: "https://tiles.example.org",
      grid: { rows: [-30, -10, 10], cols: [-100, -80, -60, -40], ...axes },
    }).grid;

  expect(gridOf({ invert_x: false, invert_y: true, swap_axes: true })).toEqual({
    columns: [
      { from: -100, to: -80, name: "1" },
      { from: -80, to: -60, name: "2" },
      { from: -60, to: -40, name: "3" },
    ],
    rows: [
      { from: -30, to: -10, name: "B" },
      { from: -10, to: 10, name: "A" },
    ],
  });
  expect(gridOf({ invert_x: true, invert_y: false, swap_axes: false })).toEqual(
    {
      columns: [
        { from: -100, to: -80, name: "C" },
        { from: -80, to: -60, name: "B" },
        { from: -60, to: -40, name: "A" },
      ],
      rows: [
        { from: -30, to: -10, name: "1" },
        { from: -10, to: 10, name: "2" },
      ],
    },
  );
});

test("lists the levels from the bottom up, including restricted ones", () => {
  const level = {
    id: 1,
    title: "Level 2",
    short_label: "2",
    level_index: "2",
    on_top_of: null,
    access_restriction: null,
    base_altitude: 10.5,
  };

  expect(
    parseLevels([
      level,
      {
        ...level,
        id: 2,
        title: "Level 0",
        short_label: "0",
        level_index: "0",
        base_altitude: 0,
      },
      { ...level, id: 3, on_top_of: 1 },
      {
        ...level,
        id: 4,
        title: "Basement",
        short_label: "Z",
        level_index: "-0.5",
        access_restriction: 47,
        base_altitude: -3.5,
      },
    ]),
  ).toEqual([
    {
      id: 4,
      title: "Basement",
      name: "Z",
      index: "-0.5",
      includes: [],
      isRestricted: true,
    },
    {
      id: 2,
      title: "Level 0",
      name: "0",
      index: "0",
      includes: [],
      isRestricted: false,
    },
    {
      id: 1,
      title: "Level 2",
      name: "2",
      index: "2",
      includes: [3],
      isRestricted: false,
    },
  ]);
});

test("reads the places and their labels, even next to malformed ones", () => {
  const hall = {
    id: 3,
    effective_slug: "ha1",
    title: "Hall A1",
    subtitle: "Space, Level 0",
    add_search: "Halle A1",
    locations: [4, 5],
    label_override: "A1",
    effective_label_settings: { min_zoom: -10, max_zoom: 1.8, font_size: 24 },
    point: [2, 262.84, 230.82],
    bounds: [
      [195, 155],
      [334, 306],
    ],
  };
  const { point: _, bounds: __, ...group } = hall;
  const label = {
    id: 3,
    level: 2,
    point: { x: 262.84, y: 230.82 },
    text: "A1",
    fontSize: 24,
    minZoom: -10,
    maxZoom: 1.8,
  };
  const place = {
    id: 3,
    slug: "ha1",
    title: "Hall A1",
    subtitle: "Space, Level 0",
    keywords: "Halle A1",
    members: [4, 5],
    position: { level: 2, point: { x: 262.84, y: 230.82 } },
    bounds: { left: 195, bottom: 155, right: 334, top: 306 },
    label,
  };
  const nowhere = { ...place, position: null, bounds: null, label: null };

  expect(
    parsePlaces([
      null,
      { ...hall, title: undefined },
      hall,
      { ...hall, id: 4, label_override: null },
      { ...hall, id: 5, effective_label_settings: null },
      { ...group, id: 6 },
      { ...group, id: 7, point: null, bounds: null },
    ]),
  ).toEqual([
    place,
    { ...place, id: 4, label: { ...label, id: 4, text: "Hall A1" } },
    { ...place, id: 5, label: null },
    { ...nowhere, id: 6 },
    { ...nowhere, id: 7 },
  ]);
  // An error page must not replace the stored places with none.
  expect(() => parsePlaces({ detail: "Not found" })).toThrow();
});
