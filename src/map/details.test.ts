import { expect, test } from "vitest";
import { parseDetails, parseLocation } from "./details";

const place = (slug: string, title: string) => ({
  id: 38,
  slug,
  title,
  can_search: true,
});

test("reads the link and one fact per value, without the empty ones", () => {
  const url = "https://hub.example/assembly/1";
  const details = parseDetails({
    id: 1400,
    external_url: { title: "view in hub", url },
    display: [
      ["Type", "Area"],
      ["Space", place("hb4-0", "Hall B4")],
      ["Unexpected", { unknown: [1] }],
      ["Areas", []],
      ["Access Restriction", null],
      ["Description", ""],
      ["Groups", [place("habitat", "Habitat"), place("food", "Food")]],
    ],
  });

  expect(details).toEqual({
    link: { title: "view in hub", url },
    facts: [
      { title: "Type", text: "Area", slug: null },
      { title: "Space", text: "Hall B4", slug: "hb4-0" },
      { title: "Groups", text: "Habitat", slug: "habitat" },
      { title: "Groups", text: "Food", slug: "food" },
    ],
  });
});

test("lists the areas, then the space, and none of them as nearby", () => {
  const location = {
    title: "In z-Labor e.V.",
    subtitle: "38K, ChaosZone",
    space: 38,
    areas: [2816, 1400],
    nearby: [1400, 38, 2711, 2816, 12],
  };

  expect(parseLocation(location)).toEqual({
    title: "In z-Labor e.V.",
    subtitle: "38K, ChaosZone",
    here: [2816, 1400, 38],
    nearby: [2711, 12],
  });
  expect(parseLocation({ ...location, space: null }).here).toEqual([
    2816, 1400,
  ]);
});
