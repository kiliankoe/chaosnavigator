import { expect, test } from "vitest";
import { sampleSchedule, sampleSession } from "./sample";
import type { Room, Session } from "./schedule";
import { createSearch } from "./search";

function searchIds(sessions: Partial<Session>[], query: string) {
  const search = createSearch(
    sampleSchedule({ sessions: sessions.map((s) => sampleSession(s)) }),
  );
  return search(query).sessions.map((session) => session.id);
}

test.each([
  "lockpicking",
  "beginners",
  "lovelace",
  "fountain",
  "hardware",
  "tools",
  "bring",
  "mitbringen",
])("finds a session without a room by %s", (query) => {
  const session = {
    id: "found",
    title: "Lockpicking",
    subtitle: "For beginners",
    people: [
      { id: "p1", name: "Grace Hopper" },
      { id: "p2", name: "Ada Lovelace" },
    ],
    place: "By the fountain",
    track: { name: "Hardware", color: "#c892d6" },
    abstract: "Tools provided",
    description: { en: "Bring locks", de: "Schlösser mitbringen" },
  };

  expect(searchIds([{ id: "other" }, session], query)).toEqual(["found"]);
});

test("needs every word, in any field and as any part of a word", () => {
  const sessions = [
    { id: "both", title: "Lockpicking", people: [{ id: "p1", name: "Ada" }] },
    { id: "one", title: "Lockpicking", people: [{ id: "p2", name: "Grace" }] },
  ];

  expect(searchIds(sessions, "  ada   pick ")).toEqual(["both"]);
});

test("ignores case and diacritics in both the query and the session", () => {
  const sessions = [
    { id: "accented", title: "Café Zürich" },
    { id: "plain", title: "CAFE ZURICH", start: 1 },
  ];

  expect(searchIds(sessions, "cafe ZÜRICH")).toEqual(["accented", "plain"]);
});

test("lists full title matches first, each group by start", () => {
  const sessions = [
    { id: "partial title", title: "Radio", subtitle: "Waves", start: 1 },
    { id: "late title", title: "Radio waves", start: 4 },
    { id: "no title", abstract: "Radio waves", start: 0 },
    { id: "early title", title: "Waves of radio", start: 3 },
  ];

  expect(searchIds(sessions, "radio waves")).toEqual([
    "early title",
    "late title",
    "no title",
    "partial title",
  ]);
});

test("finds rooms in use by name, prefix matches first, else in schedule order", () => {
  const names = ["Kleiner Saal 1", "1. Saal", "SÄAL 10", "Saal 1", "Saal 2"];
  const rooms = [...names, "Saal 1 unused"].map(
    (name): Room => ({ id: name, name, type: "OTHER" }),
  );
  const sessions = names.map((name) =>
    sampleSession({ id: name, roomId: name }),
  );
  const search = createSearch(sampleSchedule({ rooms, sessions }));

  expect(search("saal 1").rooms.map(({ name }) => name)).toEqual([
    "SÄAL 10",
    "Saal 1",
    "Kleiner Saal 1",
    "1. Saal",
  ]);
});

test("finds each person once by name, prefix matches first, else by name", () => {
  const ada = { id: "p1", name: "Ada Lovelace" };
  const namesake = { id: "p2", name: "Ada Lovelace" };
  const accented = { id: "p3", name: "Ádá Lamarr" };
  const lena = { id: "p4", name: "Lena Adams" };
  const abel = { id: "p5", name: "Abel Nevada" };
  const missesWord = { id: "p6", name: "Ada Byron" };
  const late = sampleSession({
    id: "late",
    start: 2,
    people: [ada, namesake, lena, missesWord, abel, accented],
  });
  const early = sampleSession({ id: "early", start: 1, people: [ada] });
  const search = createSearch(sampleSchedule({ sessions: [late, early] }));

  // The trailing space is there while the next word is being typed.
  expect(search("ada l ").people).toEqual([
    { person: accented, sessions: [late] },
    { person: ada, sessions: [early, late] },
    { person: namesake, sessions: [late] },
    { person: abel, sessions: [late] },
    { person: lena, sessions: [late] },
  ]);
});

test("finds nothing for a blank query", () => {
  const search = createSearch(
    sampleSchedule({
      rooms: [{ id: "r1", name: "Saal 1", type: "OTHER" }],
      sessions: [
        sampleSession({ roomId: "r1", people: [{ id: "p1", name: "Ada" }] }),
      ],
    }),
  );

  expect(search(" \t")).toEqual({ rooms: [], people: [], sessions: [] });
});
