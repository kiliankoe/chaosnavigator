import { dayAt } from "@/calendar/layout";
import type { Day, Schedule, Session } from "@/schedule/schedule";

/** `day` is null for the last section, which holds the ended sessions. */
export type AgendaSection = { day: Day | null; sessions: Session[] };

/** The favorite sessions by start, under the day they start on. */
export function agenda(
  schedule: Schedule,
  favorites: ReadonlySet<string>,
  now: number,
): AgendaSection[] {
  const favored = schedule.sessions
    .filter(({ id }) => favorites.has(id))
    .sort((a, b) => a.start - b.start);
  const ahead = favored.filter(({ end }) => end > now);

  return [
    ...schedule.days.map((day) => ({
      day,
      sessions: ahead.filter(
        ({ start }) => dayAt(schedule.days, start) === day,
      ),
    })),
    { day: null, sessions: favored.filter(({ end }) => end <= now) },
  ].filter(({ sessions }) => sessions.length > 0);
}
