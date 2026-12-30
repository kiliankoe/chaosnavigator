import type { Day } from "@/schedule/schedule";
import { dayOf, type TimeSpan } from "./layout";

/** `day` is a number, or null for the last section, which holds the ended entries. */
export type AgendaSection<T> = { day: number | null; data: T[] };

/** Entries by start, under the day they start on, which includes the night after it. */
export function agenda<T extends TimeSpan>(
  days: Day[],
  entries: T[],
  now: number,
): AgendaSection<T>[] {
  const sections = new Map<number, AgendaSection<T>>();
  const ended: T[] = [];
  for (const entry of [...entries].sort((a, b) => a.start - b.start)) {
    if (entry.end <= now) {
      ended.push(entry);
      continue;
    }
    const day = dayOf(days, entry.start);
    const section = sections.get(day) ?? { day, data: [] };
    section.data.push(entry);
    sections.set(day, section);
  }
  return [
    ...sections.values(),
    ...(ended.length > 0 ? [{ day: null, data: ended }] : []),
  ];
}
