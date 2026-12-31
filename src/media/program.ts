import { dayOf } from "@/calendar/layout";
import type { Schedule, Session } from "@/schedule/schedule";

/** What runs in a room, and what follows on the same day. */
export function sessionsAround(
  { days, sessions }: Schedule,
  roomId: string | null,
  now: number,
): { current: Session | null; next: Session | null } {
  const inRoom = sessions
    .filter((session) => roomId !== null && session.roomId === roomId)
    .sort((a, b) => a.start - b.start);
  return {
    current: inRoom.find(({ start, end }) => start <= now && now < end) ?? null,
    next:
      inRoom.find(
        ({ start }) => start > now && dayOf(days, start) === dayOf(days, now),
      ) ?? null,
  };
}

const MAX_OVERRUN_MS = 15 * 60_000;

/** What there is to watch of a session at a moment. */
export function phaseOf(
  { start, end, roomId }: Session,
  sessions: Session[],
  now: number,
): "live" | "ended" | null {
  if (now < start) return null;
  // Talks run over, until the stream shows the next session.
  const following = sessions
    .filter((other) => other.roomId === roomId && other.start > start)
    .map((other) => Math.max(end, other.start));
  return now < Math.min(end + MAX_OVERRUN_MS, ...following) ? "live" : "ended";
}
