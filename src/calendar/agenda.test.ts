import { expect, test } from "vitest";
import { agenda } from "./agenda";

const hour = 3_600_000;
const eventStart = Date.parse("2026-12-27T06:00:00+01:00");
const days = [0, 1, 2, 3].map((offset) => ({
  index: offset + 1,
  start: eventStart + offset * 24 * hour,
  end: eventStart + (offset + 1) * 24 * hour,
}));

/** An entry by its start and end in hours after the event's start. */
function lasting(id: string, start: number, end: number) {
  return { id, start: eventStart + start * hour, end: eventStart + end * hour };
}

test("lists what is ahead or running by day, then what has ended", () => {
  // Runs into the second day.
  const overnight = lasting("overnight", 23, 27);
  const upcoming = lasting("upcoming", 28, 29);
  const lastDay = lasting("last day", 72, 73);
  const early = lasting("early", 2, 3);
  const justEnded = lasting("just ended", 25, 26);
  const entries = [lastDay, justEnded, upcoming, early, overnight];

  expect(agenda(days, entries, eventStart + 26 * hour)).toEqual([
    { day: days[0], data: [overnight] },
    { day: days[1], data: [upcoming] },
    { day: days[3], data: [lastDay] },
    { day: null, data: [early, justEnded] },
  ]);
});
