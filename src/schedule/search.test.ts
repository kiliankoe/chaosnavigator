import { expect, test } from "vitest";
import { sampleSchedule, sampleSession } from "./sample";
import type { Session } from "./schedule";
import { createSearch } from "./search";

function searchIds(sessions: Partial<Session>[], query: string) {
  const search = createSearch(
    sampleSchedule({ sessions: sessions.map((s) => sampleSession(s)) }),
  );
  return search(query).map((session) => session.id);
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
      { id: "grace", name: "Grace Hopper" },
      { id: "ada", name: "Ada Lovelace" },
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
    { id: "both", title: "Lockpicking", people: [{ id: "ada", name: "Ada" }] },
    { id: "one", title: "Lockpicking", people: [{ id: "grace", name: "Grace" }] },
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

test("finds nothing for a blank query", () => {
  expect(searchIds([{}], " \t")).toEqual([]);
});
