import type { Day } from "@/schedule/schedule";
import { dayOf, type TimeSpan } from "./layout";

export type AgendaSection<T> = { day: number; hasEnded: boolean; data: T[] };

/**
 * Entries by start, under the day they start on, which includes the night after
 * it. The days of the ended entries come last.
 */
export function agenda<T extends TimeSpan>(
  days: Day[],
  entries: T[],
  now: number,
): AgendaSection<T>[] {
  const ahead = new Map<number, AgendaSection<T>>();
  const ended = new Map<number, AgendaSection<T>>();
  for (const entry of [...entries].sort((a, b) => a.start - b.start)) {
    const hasEnded = entry.end <= now;
    const sections = hasEnded ? ended : ahead;
    const day = dayOf(days, entry.start);
    const section = sections.get(day) ?? { day, hasEnded, data: [] };
    section.data.push(entry);
    sections.set(day, section);
  }
  return [...ahead.values(), ...ended.values()];
}
