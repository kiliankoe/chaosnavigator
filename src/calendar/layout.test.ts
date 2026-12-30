import * as fc from "fast-check";
import { expect, test } from "vitest";
import { sampleSchedule, sampleSession } from "@/schedule/sample";
import type { Room, RoomType } from "@/schedule/schedule";
import {
  dayAt,
  elsewhere,
  openingTime,
  placeInLanes,
  programStart,
  roomColumns,
  type TimeSpan,
} from "./layout";

const minute = 60_000;
const hour = 60 * minute;

function overlap(a: TimeSpan, b: TimeSpan): boolean {
  return a.start < b.end && b.start < a.end;
}

/** Groups connected through overlaps. */
function clustersOf(entries: TimeSpan[]): TimeSpan[][] {
  const clusters: TimeSpan[][] = [];
  let clusterEnd = Number.NEGATIVE_INFINITY;
  for (const entry of [...entries].sort((a, b) => a.start - b.start)) {
    if (entry.start >= clusterEnd) clusters.push([]);
    clusters.at(-1)?.push(entry);
    clusterEnd = Math.max(clusterEnd, entry.end);
  }
  return clusters;
}

/** The most entries running at once, which is the fewest lanes possible. */
function mostAtOnce(entries: TimeSpan[]): number {
  const runningAt = (time: number) =>
    entries.filter(({ start, end }) => start <= time && time < end).length;
  return Math.max(...entries.map(({ start }) => runningAt(start)));
}

// Small numbers make overlapping and touching entries likely.
const entriesArbitrary = fc.array(
  fc
    .record({ start: fc.nat(20), length: fc.integer({ min: 1, max: 6 }) })
    .map(({ start, length }) => ({ start, end: start + length })),
  { maxLength: 12 },
);

test("places overlapping entries side by side in the fewest lanes", async () => {
  await fc.assert(
    fc.property(entriesArbitrary, (entries) => {
      const placed = placeInLanes(entries);

      expect(placed).toHaveLength(entries.length);
      expect(new Set(placed.map(({ entry }) => entry))).toEqual(
        new Set(entries),
      );
      expect(placed.map(({ entry }) => entry.start)).toEqual(
        entries.map(({ start }) => start).sort((a, b) => a - b),
      );

      for (const cluster of clustersOf(entries)) {
        const lanes = mostAtOnce(cluster);
        const members = placed.filter(({ entry }) => cluster.includes(entry));
        for (const member of members) {
          expect(member.lanes).toBe(lanes);
          expect(member.lane).toBeGreaterThanOrEqual(0);
          expect(member.lane).toBeLessThan(lanes);
          expect(
            members.filter(
              (other) =>
                other.lane === member.lane &&
                overlap(other.entry, member.entry),
            ),
          ).toEqual([member]);
        }
      }
    }),
  );
});

function room(id: string, type: RoomType): Room {
  return { id, name: id, type };
}

test("orders the columns of used rooms by type, then as in the schedule", () => {
  const rooms = [
    room("other", "OTHER"),
    room("workshop", "WORKSHOP"),
    room("stage z", "STAGE"),
    room("unused", "STAGE"),
    room("stage a", "STAGE"),
    room("hall", "LECTURE_HALL"),
  ];
  const sessions = rooms
    .filter(({ id }) => id !== "unused")
    .map(({ id }) => sampleSession({ id: `in ${id}`, roomId: id }));

  const columns = roomColumns(sampleSchedule({ rooms, sessions }));

  expect(
    columns.map((column) => [column.room.id, column.sessions.map((s) => s.id)]),
  ).toEqual([
    ["hall", ["in hall"]],
    ["stage z", ["in stage z"]],
    ["stage a", ["in stage a"]],
    ["workshop", ["in workshop"]],
    ["other", ["in other"]],
  ]);
});

test("groups sessions without a room column by the hour they start in", () => {
  const ten = Date.UTC(2026, 11, 27, 10);
  const sessions = [
    sampleSession({ id: "13:00", start: ten + 3 * hour }),
    sampleSession({ id: "10:59", start: ten + 59 * minute }),
    sampleSession({ id: "in hall", start: ten, roomId: "hall" }),
    // No column shows a room missing from the schedule.
    sampleSession({ id: "10:30", start: ten + 30 * minute, roomId: "gone" }),
    sampleSession({ id: "11:00", start: ten + hour }),
  ];

  const groups = elsewhere(
    sampleSchedule({ rooms: [room("hall", "LECTURE_HALL")], sessions }),
  );

  expect(
    groups.map((group) => [group.start, group.sessions.map((s) => s.id)]),
  ).toEqual([
    [ten, ["10:30", "10:59"]],
    [ten + hour, ["11:00"]],
    [ten + 3 * hour, ["13:00"]],
  ]);
});

const eventStart = Date.parse("2026-12-27T06:00:00+01:00");
const firstDay = { index: 1, start: eventStart, end: eventStart + 24 * hour };
const days = [0, 1, 2, 3].map((offset) => ({
  index: offset + 1,
  start: eventStart + offset * 24 * hour,
  end: eventStart + (offset + 1) * 24 * hour,
}));
const eventEnd = eventStart + 4 * 24 * hour;

/** Sessions by their start in hours after the event's start. */
function program(
  ...sessions: { at: number; kind: "official" | "assembly"; roomId?: string }[]
) {
  return sampleSchedule({
    days,
    rooms: [room("hall", "LECTURE_HALL")],
    sessions: sessions.map(({ at, kind, roomId = null }) =>
      sampleSession({
        start: eventStart + at * hour,
        end: eventStart + (at + 1) * hour,
        kind,
        roomId,
      }),
    ),
  });
}

const roomless = { at: 1, kind: "official" } as const;
const assembly = { at: 2, kind: "assembly", roomId: "hall" } as const;
const official = { at: 5, kind: "official", roomId: "hall" } as const;
const laterOfficial = { ...official, at: 7 };
// Starts exactly when the first day ends.
const nextDay = { ...official, at: 24 };

test.each([
  [
    "its first official session with a room",
    [nextDay, laterOfficial, official, assembly, roomless],
    5,
  ],
  [
    "its first session with a room if none is official",
    [nextDay, assembly, roomless],
    2,
  ],
  ["the day itself if no session has a room", [nextDay, roomless], 0],
])("starts the program of a day with %s", (_, sessions, hours) => {
  expect(programStart(program(...sessions), firstDay)).toBe(
    eventStart + hours * hour,
  );
});

test("opens at the current time only during the event", () => {
  const schedule = program(official, nextDay);
  const during = eventStart + 30 * hour;
  const firstProgram = eventStart + official.at * hour;

  expect(openingTime(schedule, during)).toBe(during);
  expect(openingTime(schedule, eventStart - hour)).toBe(firstProgram);
  expect(openingTime(schedule, eventEnd + hour)).toBe(firstProgram);
});

test.each([
  ["before the event", eventStart - hour, 1],
  ["just before the day changes", eventStart + 24 * hour - 1, 1],
  ["when the day changes", eventStart + 24 * hour, 2],
  ["after the event", eventEnd + hour, 4],
])("finds the day %s", (_, time, index) => {
  expect(dayAt(days, time).index).toBe(index);
});
