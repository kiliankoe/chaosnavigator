import type {
  Day,
  Room,
  RoomType,
  Schedule,
  Session,
} from "@/schedule/schedule";
import { HOUR_MS } from "./geometry";

/** Any calendar entry. Both times are milliseconds since the epoch. */
export type TimeSpan = { start: number; end: number };

/** `lane` counts from 0. All entries of an overlapping cluster share `lanes`. */
export type Placed<T> = { entry: T; lane: number; lanes: number };

/**
 * Places the entries of one column side by side where they overlap.
 *
 * A cluster is a group of entries connected through overlaps. Entries that
 * only touch do not overlap. Each cluster uses as few lanes as possible.
 * The result is ordered by start.
 */
export function placeInLanes<T extends TimeSpan>(entries: T[]): Placed<T>[] {
  const placed: Placed<T>[] = [];
  let cluster: Placed<T>[] = [];
  let laneEnds: number[] = [];

  const closeCluster = () => {
    for (const member of cluster) member.lanes = laneEnds.length;
    placed.push(...cluster);
    cluster = [];
    laneEnds = [];
  };

  for (const entry of [...entries].sort((a, b) => a.start - b.start)) {
    if (laneEnds.every((end) => end <= entry.start)) closeCluster();
    const free = laneEnds.findIndex((end) => end <= entry.start);
    const lane = free === -1 ? laneEnds.length : free;
    laneEnds[lane] = entry.end;
    cluster.push({ entry, lane, lanes: 0 });
  }
  closeCluster();
  return placed;
}

const ROOM_TYPES: RoomType[] = ["LECTURE_HALL", "STAGE", "WORKSHOP", "OTHER"];

function groupBy<K, T>(items: T[], keyOf: (item: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

/**
 * Whether to point out the sessions of a room that are not recorded. Where most
 * refuse, such as DJ sets in a lounge, nobody expects a recording.
 */
export function pointsOutRefusals(sessions: Session[]): boolean {
  const refused = sessions.filter(({ recording }) => recording === "refused");
  return refused.length > 0 && refused.length <= sessions.length / 2;
}

export type RoomColumn = { room: Room; sessions: Session[] };

/**
 * One column per room that has sessions: lecture halls first, then stages,
 * workshop rooms and others. Within a type, the schedule's order is kept.
 */
export function roomColumns(schedule: Schedule): RoomColumn[] {
  const byRoom = groupBy(schedule.sessions, ({ roomId }) => roomId);
  return ROOM_TYPES.flatMap((type) =>
    schedule.rooms
      .filter((room) => room.type === type)
      .map((room) => ({ room, sessions: byRoom.get(room.id) ?? [] }))
      .filter(({ sessions }) => sessions.length > 0),
  );
}

/** `sessions` start within the hour, `running` have started before it. */
export type HourGroup = {
  start: number;
  sessions: Session[];
  running: Session[];
};

/**
 * Groups sessions by full hour, ordered by time, and sessions by their start.
 * Hours in which nothing starts or runs are left out.
 */
export function groupByHour(sessions: Session[]): HourGroup[] {
  const groups = new Map<number, HourGroup>();
  const groupAt = (start: number) => {
    const group = groups.get(start) ?? { start, sessions: [], running: [] };
    groups.set(start, group);
    return group;
  };

  for (const session of [...sessions].sort((a, b) => a.start - b.start)) {
    const first = session.start - (session.start % HOUR_MS);
    groupAt(first).sessions.push(session);
    for (let hour = first + HOUR_MS; hour < session.end; hour += HOUR_MS) {
      groupAt(hour).running.push(session);
    }
  }
  return [...groups.values()].sort((a, b) => a.start - b.start);
}

/** Takes the place of a room's ID for sessions without a room column. */
export const ELSEWHERE = "elsewhere";

/** The column that shows a session: its room, or `ELSEWHERE`. */
export function columnOf(schedule: Schedule, { roomId }: Session): string {
  return schedule.rooms.some(({ id }) => id === roomId) && roomId
    ? roomId
    : ELSEWHERE;
}

/** Sessions that belong to no room column. */
export function elsewhere(schedule: Schedule): HourGroup[] {
  return groupByHour(
    schedule.sessions.filter(
      (session) => columnOf(schedule, session) === ELSEWHERE,
    ),
  );
}

const MAX_OCCUPYING_MS = 6 * HOUR_MS;

/**
 * The favorite sessions that keep their visitor busy. People only drop in on
 * longer ones, such as a workshop that is open all day.
 */
export function occupying(
  schedule: Schedule,
  favorites: ReadonlySet<string>,
): Session[] {
  return schedule.sessions.filter(
    ({ id, start, end }) =>
      favorites.has(id) && end - start <= MAX_OCCUPYING_MS,
  );
}

/**
 * When the program of a day starts: with its first official session that has a
 * room. Without one, its first session with a room counts, else the day itself.
 * Only sessions that start within the day are considered.
 */
export function programStart(schedule: Schedule, day: Day): number {
  const sessions = schedule.sessions.filter(
    ({ roomId, start }) =>
      roomId !== null && start >= day.start && start < day.end,
  );
  const official = sessions.filter(({ kind }) => kind === "official");
  const starts = (official.length > 0 ? official : sessions).map(
    ({ start }) => start,
  );
  return starts.length > 0 ? Math.min(...starts) : day.start;
}

/** The time the calendar opens at: now during the event, else day 1's program. */
export function openingTime(schedule: Schedule, now: number): number {
  const first = schedule.days[0];
  const last = schedule.days.at(-1);
  if (!first || !last) return now;
  return now >= first.start && now < last.end
    ? now
    : programStart(schedule, first);
}

const DAY_MS = 24 * HOUR_MS;
// For visitors, a day only ends during the night. The schedule's days change
// even later, at 6.
const NIGHT_MS = 4 * HOUR_MS;

/**
 * The number of the day by calendar date, for labels that name a time. Days
 * count on before and after the event: with days 1 to 4, build-up is on day 0
 * and teardown on day 5.
 */
export function dateOf(days: Day[], time: number): number {
  const first = days[0];
  if (!first) throw new Error("A schedule has at least one day");
  return first.index + Math.floor((time - first.midnight) / DAY_MS);
}

/** The number of the day a time is grouped under. The night ends the day. */
export function dayOf(days: Day[], time: number): number {
  return dateOf(days, time - NIGHT_MS);
}

/** The event's day a time is grouped under, or else the closest one. */
export function dayAt(days: Day[], time: number): Day {
  const index = dayOf(days, time);
  const day = days.filter((candidate) => candidate.index <= index).at(-1);
  return day ?? (days[0] as Day);
}

/** Build-up and teardown happen outside of the calendar's days. */
export function isInCalendar(
  { start, end }: TimeSpan,
  { days }: Schedule,
): boolean {
  const [first, last] = [days[0], days.at(-1)];
  return !!first && !!last && end > first.start && start < last.end;
}

/**
 * The first part of a span, at least `minimum` long, that no busy span
 * overlaps. Null when there is none.
 */
export function firstGap(
  { start, end }: TimeSpan,
  busy: TimeSpan[],
  minimum: number,
): TimeSpan | null {
  let free = start;
  for (const next of [...busy].sort((a, b) => a.start - b.start)) {
    if (next.end <= free) continue;
    if (Math.min(next.start, end) - free >= minimum) {
      return { start: free, end: Math.min(next.start, end) };
    }
    free = next.end;
  }
  return end - free >= minimum ? { start: free, end } : null;
}
