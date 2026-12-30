import { expect, test } from "vitest";
import { parseShifts } from "./shifts";

const entry = {
  title: "Gate team",
  description: "Meet at the **gate**.",
  link: "https://engel.example.org/shifts/4218",
  Comment: "Bring gloves",
  SID: 4218,
  shifttype_name: "Build-Up",
  shifttype_description: "Heavy lifting.",
  Name: "Hall B1 Gate 2",
  map_url: "https://map.example.org/gate-2",
  start_date: "2026-12-26T10:30:00+01:00",
  end_date: "2026-12-26T12:00:00+01:00",
};
const sparse = {
  ...entry,
  SID: 4219,
  title: "",
  description: "",
  Comment: "",
  shifttype_description: "",
  map_url: "",
};
const broken = { ...entry, start_date: "soon" };

test("reads shifts, with or without optional texts, and skips broken ones", () => {
  const shift = {
    id: "4218",
    title: "Gate team",
    type: "Build-Up",
    descriptions: ["Heavy lifting.", "Meet at the **gate**."],
    comment: "Bring gloves",
    start: Date.UTC(2026, 11, 26, 9, 30),
    end: Date.UTC(2026, 11, 26, 11),
    place: "Hall B1 Gate 2",
    mapUrl: "https://map.example.org/gate-2",
    url: "https://engel.example.org/shifts/4218",
  };

  expect(parseShifts([entry, broken, null, sparse])).toEqual([
    shift,
    {
      ...shift,
      id: "4219",
      title: "Build-Up",
      descriptions: [],
      comment: null,
      mapUrl: null,
    },
  ]);
});

test("tells an unreadable export from one without shifts", () => {
  expect(parseShifts([])).toEqual([]);
  expect(() => parseShifts({ error: "maintenance" })).toThrow();
  expect(() => parseShifts([broken])).toThrow();
});
