import { expect, test } from "vitest";
import { agenda } from "./agenda";

const hour = 3_600_000;
const eventStart = Date.parse("2026-12-27T06:00:00+01:00");
const days = [0, 1, 2, 3].map((offset) => ({
  index: offset + 1,
  start: eventStart + offset * 24 * hour,
  end: eventStart + (offset + 1) * 24 * hour,
  midnight: eventStart + (offset * 24 - 6) * hour,
}));

/** An entry by its start and end in hours after the event's start. */
function lasting(id: string, start: number, end: number) {
  return { id, start: eventStart + start * hour, end: eventStart + end * hour };
}

test("lists what is ahead or running by day, then what has ended by day", () => {
  // Starts at 03:00, which still counts as the first day.
  const overnight = lasting("overnight", 21, 27);
  const upcoming = lasting("upcoming", 28, 29);
  const evening = lasting("evening", 38, 39);
  const lastDay = lasting("last day", 72, 73);
  const early = lasting("early", 2, 3);
  const noon = lasting("noon", 6, 7);
  const justEnded = lasting("just ended", 25, 26);
  const entries = [
    lastDay,
    justEnded,
    evening,
    upcoming,
    noon,
    early,
    overnight,
  ];

  expect(agenda(days, entries, eventStart + 26 * hour)).toEqual([
    { day: 1, hasEnded: false, data: [overnight] },
    { day: 2, hasEnded: false, data: [upcoming, evening] },
    { day: 4, hasEnded: false, data: [lastDay] },
    { day: 1, hasEnded: true, data: [early, noon] },
    { day: 2, hasEnded: true, data: [justEnded] },
  ]);
});
