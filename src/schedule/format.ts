import { HOUR_MS } from "@/calendar/geometry";
import { dateOf, type TimeSpan } from "@/calendar/layout";
import type { Schedule } from "./schedule";

// Creating a formatter is slow, and lists format many times.
const formatters = new Map<string, Intl.DateTimeFormat>();

const TIME = { hour: "2-digit", minute: "2-digit" } as const;
const DATE = { day: "numeric", month: "long" } as const;

function format(
  time: number,
  timeZone: string,
  options: typeof TIME | typeof DATE,
): string {
  const key = `${timeZone} ${Object.keys(options)}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-GB", { ...options, timeZone });
    formatters.set(key, formatter);
  }
  return formatter.format(time);
}

export function formatTime(time: number, timeZone: string): string {
  return format(time, timeZone, TIME);
}

/** Congress days are known by their number, not by their date. */
export function formatDay(day: number): string {
  return `Day ${day}`;
}

// Covers build-up and teardown. Nobody counts days from further away.
const COUNTED_AROUND = 10;

export function formatMoment(
  time: number,
  { days, timeZone }: Schedule,
): string {
  const day = dateOf(days, time);
  return day < 1 - COUNTED_AROUND || day > days.length + COUNTED_AROUND
    ? format(time, timeZone, DATE)
    : `${formatDay(day)}, ${formatTime(time, timeZone)}`;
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
