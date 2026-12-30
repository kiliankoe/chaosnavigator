import { HOUR_MS } from "@/calendar/geometry";
import { dayAt } from "@/calendar/layout";
import type { Day, Schedule, Session } from "./schedule";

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
export function formatDay({ index }: Day): string {
  return `Day ${index}`;
}

export function formatPeriod(
  { start, end }: Session,
  { days, timeZone }: Schedule,
): string {
  const from = `${formatDay(dayAt(days, start))}, ${formatTime(start, timeZone)}`;
  const to = formatTime(end, timeZone);
  return end - start < 24 * HOUR_MS
    ? `${from} to ${to}`
    : `${from} to ${formatDay(dayAt(days, end))}, ${to}`;
}
