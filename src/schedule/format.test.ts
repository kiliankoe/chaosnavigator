import { expect, test } from "vitest";
import { formatPeriod } from "./format";
import { sampleDocument } from "./sample";
import { parseSchedule } from "./schedule";

const schedule = parseSchedule(sampleDocument());

test.each([
  [
    "once if under 24 hours",
    "2026-12-27T23:30:00+01:00",
    "2026-12-28T00:30:00+01:00",
    "Day 1, 23:30 to 00:30",
  ],
  [
    "twice from 24 hours on",
    "2026-12-28T00:30:00+01:00",
    "2026-12-29T00:30:00+01:00",
    "Day 2, 00:30 to Day 3, 00:30",
  ],
])("names the day of a period %s", (_, start, end, text) => {
  const period = { start: Date.parse(start), end: Date.parse(end) };
  expect(formatPeriod(period, schedule)).toBe(text);
});
