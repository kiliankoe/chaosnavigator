import * as fc from "fast-check";
import { expect, test } from "vitest";
import { sampleRoom, sampleSchedule, sampleSession } from "@/schedule/sample";
import type { Room, RoomType } from "@/schedule/schedule";
import {
  columnOf,
  dateOf,
  dayAt,
  dayOf,
  ELSEWHERE,
  elsewhere,
  firstGap,
  groupByHour,
  occupying,
  openingTime,
  placeInLanes,
  pointsOutRefusals,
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
  return sampleRoom({ id, name: id, type });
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

// Quarter hours make starts and ends on the full hour likely. Distinct starts
// leave only one valid order.
const quarter = 15 * minute;
const sessionsArbitrary = fc
  .uniqueArray(
    fc.record({ start: fc.nat(24), length: fc.integer({ min: 1, max: 14 }) }),
    { selector: ({ start }) => start, maxLength: 8 },
  )
  .map((spans) =>
    spans.map(({ start, length }) =>
      sampleSession({
        id: `${start}+${length}`,
        start: start * quarter,
        end: (start + length) * quarter,
      }),
    ),
  );

test("lists the sessions starting in and running into each hour", async () => {
  await fc.assert(
    fc.property(sessionsArbitrary, (sessions) => {
      const byStart = [...sessions].sort((a, b) => a.start - b.start);
      const expected = Array.from({ length: 12 }, (_, index) => {
        const start = index * hour;
        return {
          start,
          sessions: byStart.filter(
            (session) => session.start >= start && session.start < start + hour,
          ),
          running: byStart.filter(
            (session) => session.start < start && session.end > start,
          ),
        };
      }).filter((group) => group.sessions.length + group.running.length > 0);

      expect(groupByHour(sessions)).toEqual(expected);
    }),
  );
});

test("shows sessions without a known room elsewhere", () => {
  const inHall = sampleSession({ id: "in hall", roomId: "hall" });
  const roomless = sampleSession({ id: "roomless", start: 1, end: 2 });
  const gone = sampleSession({ id: "gone", start: 2, end: 3, roomId: "gone" });
  const schedule = sampleSchedule({
    rooms: [room("hall", "LECTURE_HALL")],
    sessions: [inHall, roomless, gone],
  });

  expect(elsewhere(schedule)).toEqual([
    { start: 0, sessions: [roomless, gone], running: [] },
  ]);
  expect(
    schedule.sessions.map((session) => columnOf(schedule, session)),
  ).toEqual(["hall", ELSEWHERE, ELSEWHERE]);
});

const eventStart = Date.parse("2026-12-27T06:00:00+01:00");
const firstMidnight = Date.parse("2026-12-27T00:00:00+01:00");
const firstDay = {
  index: 1,
  start: eventStart,
  end: eventStart + 24 * hour,
  midnight: firstMidnight,
};
const days = [0, 1, 2, 3].map((offset) => ({
  index: offset + 1,
  start: firstDay.start + offset * 24 * hour,
  end: firstDay.end + offset * 24 * hour,
  midnight: firstDay.midnight + offset * 24 * hour,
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
  ["just before 04:00", firstMidnight + 28 * hour - 1, 1],
  ["at 04:00", firstMidnight + 28 * hour, 2],
  ["after the event", eventEnd + hour, 4],
])("finds the day %s", (_, time, index) => {
  expect(dayAt(days, time).index).toBe(index);
});

test("counts favorites of up to 6 hours as occupying", () => {
  const lasting = (id: string, length: number) =>
    sampleSession({ id, start: eventStart, end: eventStart + length });
  const talk = lasting("talk", hour);
  const longest = lasting("longest", 6 * hour);
  const helpdesk = lasting("helpdesk", 6 * hour + minute);
  const schedule = sampleSchedule({
    sessions: [talk, lasting("no favorite", hour), helpdesk, longest],
  });

  // Starred in another order than scheduled, and one session is gone since.
  const favorites = new Set(["longest", "gone", "helpdesk", "talk"]);

  expect(occupying(schedule, favorites)).toEqual([talk, longest]);
});

test.each([
  ["nobody refuses", ["expected", "expected"], false],
  ["half of them refuse", ["refused", "expected"], true],
  ["most refuse", ["refused", "expected", "refused"], false],
] as const)(
  "points out refused recordings if %s: %j",
  (_, recordings, expected) => {
    const sessions = recordings.map((recording) =>
      sampleSession({ recording }),
    );

    expect(pointsOutRefusals(sessions)).toBe(expected);
  },
);

test("changes the date at midnight and the day at 04:00, also outside of the event", async () => {
  await fc.assert(
    fc.property(
      fc.integer({ min: -5, max: 10 }),
      fc.nat(23),
      // The first and last moment of an hour, where a day can change.
      fc.constantFrom(0, hour - 1),
      (date, hours, sinceFullHour) => {
        const midnight = firstMidnight + (date - 1) * 24 * hour;
        const time = midnight + hours * hour + sinceFullHour;

        expect(dateOf(days, time)).toBe(date);
        expect(dayOf(days, time)).toBe(hours < 4 ? date - 1 : date);
      },
    ),
  );
});

test("finds the first gap that is long enough", async () => {
  await fc.assert(
    fc.property(
      fc.integer({ min: 4, max: 10 }),
      fc.integer({ min: 1, max: 20 }),
      entriesArbitrary,
      fc.integer({ min: 1, max: 3 }),
      (start, length, busy, minimum) => {
        const span = { start, end: start + length };
        const times = Array.from({ length: length + 1 }, (_, i) => start + i);
        const isFree = (gap: TimeSpan) =>
          gap.end <= span.end && !busy.some((entry) => overlap(entry, gap));

        const gaps = times
          .map((time) => ({ start: time, end: time + minimum }))
          .filter(isFree)
          .map((gap) => ({
            start: gap.start,
            end: times
              .filter((end) => isFree({ start: gap.start, end }))
              .at(-1),
          }));

        expect(firstGap(span, busy, minimum)).toEqual(gaps[0] ?? null);
      },
    ),
    // Gaps of exactly the minimum length are rare.
    { numRuns: 1000 },
  );
});
