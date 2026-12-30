import { HOUR_MS } from "@/calendar/geometry";
import { dateOf, type TimeSpan } from "@/calendar/layout";
import type { Schedule } from "./schedule";

// Creating a formatter is slow, and lists format many times.
const formatters = new Map<string, Intl.DateTimeFormat>();

export function formatTime(time: number, timeZone: string): string {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone,
    });
    formatters.set(timeZone, formatter);
  }
  return formatter.format(time);
}

/** Congress days are known by their number, not by their date. */
export function formatDay(day: number): string {
  return `Day ${day}`;
}

export function formatPeriod(
  { start, end }: TimeSpan,
  { days, timeZone }: Schedule,
): string {
  const from = `${formatDay(dateOf(days, start))}, ${formatTime(start, timeZone)}`;
  const to = formatTime(end, timeZone);
  return end - start < 24 * HOUR_MS
    ? `${from} to ${to}`
    : `${from} to ${formatDay(dateOf(days, end))}, ${to}`;
}
