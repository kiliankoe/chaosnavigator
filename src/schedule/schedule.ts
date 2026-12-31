import { z } from "zod";
import { listOf } from "./lists";

/** All times are milliseconds since the epoch. */
export type Day = {
  index: number;
  start: number;
  end: number;
  /** When the calendar date of the start begins. */
  midnight: number;
};

export type RoomType = "LECTURE_HALL" | "STAGE" | "WORKSHOP" | "OTHER";

export type Room = {
  id: string;
  name: string;
  type: RoomType;
  /** The room on c3nav. */
  mapUrl: string | null;
  /** Of the assembly that the room belongs to. */
  assemblyId: string | null;
};

export type Link = { title: string; url: string };

export type Person = { id: string; name: string };

export type Session = {
  id: string;
  title: string;
  subtitle: string | null;
  abstract: string | null;
  /** Markdown, by language code. */
  description: Record<string, string>;
  start: number;
  end: number;
  roomId: string | null;
  /** Where the session takes place: the name of its room, else free text. */
  place: string | null;
  kind: "official" | "assembly" | "sos";
  /** Everyone involved, not only speakers. */
  people: Person[];
  languages: string[];
  interpretations: string[];
  track: { name: string; color: string } | null;
  url: string | null;
  links: Link[];
  /** Whether a recording can be expected. Null in rooms that record nothing. */
  recording: "expected" | "refused" | null;
};

export type Schedule = {
  title: string;
  timeZone: string;
  days: Day[];
  rooms: Room[];
  sessions: Session[];
};

const time = z.iso
  .datetime({ offset: true })
  .transform((iso) => Date.parse(iso));
const named = z.object({ name: z.string() });

const daySchema = z
  .object({ index: z.number(), start: z.string(), end: time })
  .transform(({ start, ...day }) => ({
    ...day,
    start,
    // Keeps the offset of the event.
    midnight: start.replace(/T\d\d:\d\d(:\d\d(\.\d+)?)?/, "T00:00:00"),
  }))
  .pipe(
    z.object({
      index: z.number(),
      start: time,
      end: z.number(),
      midnight: time,
    }),
  );

function isOnC3nav(url: string): boolean {
  try {
    return /(^|\.)c3nav\.de$/.test(new URL(url).hostname);
  } catch {
    return false;
  }
}

const linkSchema = z.object({
  type: z.string().nullish(),
  title: z.string().nullish(),
  url: z.string(),
});

const roomSchema = z
  .object({
    guid: z.string(),
    name: z.string(),
    type: z.enum(["LECTURE_HALL", "STAGE", "WORKSHOP", "OTHER"]).catch("OTHER"),
    links: listOf(linkSchema).nullish().catch(null),
    parent: z
      .object({ type: z.literal("Assembly"), guid: z.string() })
      .nullish()
      .catch(null),
  })
  .transform(
    ({ guid, name, type, links, parent }): Room => ({
      id: guid,
      name,
      type,
      mapUrl: links?.find(({ url }) => isOnC3nav(url))?.url ?? null,
      assemblyId: parent?.guid ?? null,
    }),
  );

const recordingRoomSchema = z.object({
  guid: z.string(),
  features: z.object({ recording: z.literal("RECORD_BY_DEFAULT") }),
});

const trackSchema = z.object({
  slug: z.string(),
  name: z.string(),
  colors: z.object({ light: z.string() }),
});

// Longer sessions have a mistyped date. The calendar would draw every hour.
const MAX_DURATION_MS = 14 * 24 * 3_600_000;

const eventSchema = z
  .object({
    guid: z.string(),
    title: z.string(),
    subtitle: z.string().nullish(),
    abstract: z.string().nullish(),
    description: z.record(z.string(), z.string()).nullish().catch(null),
    start: time,
    end: time,
    room: named.extend({ guid: z.string() }).nullish(),
    location: named.nullish().catch(null),
    meta: z.object({
      kind: z.enum(["official", "assembly", "sos"]).catch("assembly"),
    }),
    participants: listOf(named.extend({ guid: z.string() })),
    languages: listOf(z.string()),
    interpretations: listOf(z.string()),
    track: z.object({ slug: z.string() }).nullish().catch(null),
    url: z.string().nullish(),
    links: listOf(linkSchema),
    flags: listOf(z.string()).catch([]),
  })
  .refine(({ start, end }) => start < end && end - start < MAX_DURATION_MS);

function isTimeZone(name: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: name });
    return true;
  } catch {
    return false;
  }
}

/** Web pages linked from an event. Some addresses are relative to its own. */
function webLinks({ url: base, links }: z.infer<typeof eventSchema>): Link[] {
  return links.flatMap(({ type, title, url }) => {
    // Nearly every session has a feedback form, which would only be noise.
    if (type === "FEEDBACK") return [];
    try {
      const { href, protocol } = new URL(url, base ?? undefined);
      return /^https?:$/.test(protocol)
        ? [{ title: title || href, url: href }]
        : [];
    } catch {
      return [];
    }
  });
}

const documentSchema = z.object({
  schedule: z.object({
    conference: z.object({
      title: z.string(),
      timeZone: named.refine(({ name }) => isTimeZone(name)),
      days: z.array(daySchema).min(1),
      rooms: z.unknown(),
      tracks: listOf(trackSchema),
    }),
    events: z.array(z.unknown()),
  }),
});

/**
 * Reads a Schedule2 document (https://c3voc.de/schedule/schema2.json).
 *
 * A broken session, room or track is left out instead of failing the whole
 * schedule. Throws when the document itself or its days are unusable.
 */
export function parseSchedule(document: unknown): Schedule {
  const { schedule } = documentSchema.parse(document);
  const { conference } = schedule;
  const events = listOf(eventSchema).parse(schedule.events);
  if (events.length === 0 && schedule.events.length > 0) {
    throw new Error("The schedule has sessions, but none is readable");
  }
  const tracks = new Map(
    conference.tracks.map(({ slug, name, colors }) => [
      slug,
      { name, color: colors.light },
    ]),
  );

  const recordingRooms = new Set(
    listOf(recordingRoomSchema)
      .parse(conference.rooms)
      .map(({ guid }) => guid),
  );
  const recordingOf = ({ room, flags }: z.infer<typeof eventSchema>) => {
    if (!room || !recordingRooms.has(room.guid)) return null;
    return flags.includes("DO_NOT_RECORD") ? "refused" : "expected";
  };

  return {
    title: conference.title,
    timeZone: conference.timeZone.name,
    days: conference.days,
    rooms: listOf(roomSchema).parse(conference.rooms),
    sessions: events.map((event) => ({
      id: event.guid,
      title: event.title,
      subtitle: event.subtitle || null,
      abstract: event.abstract || null,
      description: event.description ?? {},
      start: event.start,
      end: event.end,
      roomId: event.room?.guid ?? null,
      place: event.room?.name ?? event.location?.name ?? null,
      kind: event.meta.kind,
      people: event.participants.map(({ guid, name }) => ({ id: guid, name })),
      languages: event.languages,
      interpretations: event.interpretations,
      track: tracks.get(event.track?.slug ?? "") ?? null,
      url: event.url ?? null,
      links: webLinks(event),
      recording: recordingOf(event),
    })),
  };
}
