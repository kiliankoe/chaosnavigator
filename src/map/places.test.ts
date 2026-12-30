import { expect, test } from "vitest";
import { sampleRoom } from "@/schedule/sample";
import type { Place } from "./map";
import { createPlaceSearch, placeOf, slugOf } from "./places";

const C3NAV = "https://40c3.c3nav.de";

function place(slug: string, overrides: Partial<Place> = {}): Place {
  return {
    id: 1,
    slug,
    title: slug,
    subtitle: "",
    keywords: "",
    position: { level: 2, point: { x: 1, y: 2 } },
    bounds: null,
    label: null,
    members: [],
    ...overrides,
  };
}

test.each([
  ["/l/access", "access"],
  ["/l/a:1034/?lang=en", "a:1034"],
  ["/l/c:0:292.25:181.75/@0,640.9,285.46,3.73", "c:0:292.25:181.75"],
  ["/l/xhain/details/", "xhain"],
  ["/embed/l/heaven/@1,380.46,324.57,2", "heaven"],
  ["/@0,647.89,276.2,6", null],
  // A route from a place with the slug "l".
  ["/r/l/b/", null],
])("reads the slug in %s", (path, slug) => {
  expect(slugOf(C3NAV + path, C3NAV)).toBe(slug);
});

test("reads no slug from other hosts and from text", () => {
  expect(slugOf("https://39c3.c3nav.de/l/xhain/", C3NAV)).toBeNull();
  expect(slugOf("/l/xhain/", C3NAV)).toBeNull();
});

test("prefers the link of a room, then its GUID, its name and its assembly", () => {
  const places = [
    place("group", {
      title: "Fork",
      keywords: "guid-room guid-assembly",
      position: null,
    }),
    place("by-assembly", { keywords: "Village guid-assembly" }),
    place("by-name", { title: "Fork" }),
    place("by-guid", { keywords: "Halle guid-room" }),
  ];
  const room = sampleRoom({
    id: "guid-room",
    name: "Fork",
    mapUrl: `${C3NAV}/l/c:0:292.25:181.75/`,
    assemblyId: "guid-assembly",
  });
  const slugWith = (overrides: Partial<typeof room>) =>
    placeOf({ ...room, ...overrides }, places, C3NAV);

  expect(slugWith({})).toBe("c:0:292.25:181.75");
  const mapUrl = "https://39c3.c3nav.de/l/old/";
  expect(slugWith({ mapUrl })).toBe("by-guid");
  expect(slugWith({ mapUrl, id: "x" })).toBe("by-name");
  expect(slugWith({ mapUrl, id: "x", name: "y" })).toBe("by-assembly");
  expect(
    slugWith({ mapUrl: null, id: "x", name: "y", assemblyId: null }),
  ).toBeNull();
});

test.each([
  ["C-Base: Café 2", "cbase CAFÉ2", true],
  ["Чай", "Кофе", false],
  ["***", "!?", false],
])("compares the room %s with the place %s", (name, title, matches) => {
  const slug = placeOf(
    sampleRoom({ id: "guid-room", name }),
    [place("there", { title })],
    C3NAV,
  );

  expect(slug).toBe(matches ? "there" : null);
});

test("searches other names of places, but not their GUIDs", () => {
  const hall = place("hall", { title: "Hall A1", keywords: "Halle" });
  const assembly = place("assembly", {
    keywords: "Zelt 1f2ddfa1-7e8c-5af7-b018-ccdac5b7f5c2",
  });
  const search = createPlaceSearch([assembly, hall]);

  expect(search("a1")).toEqual([hall]);
  expect(search("zelt")).toEqual([assembly]);
});
