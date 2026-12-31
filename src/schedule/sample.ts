import type { Room, Schedule, Session } from "./schedule";

/** An event as the server sends it, held in the room "access". */
export function sampleEvent(overrides: Record<string, unknown> = {}) {
  return {
    type: "TALK",
    guid: "event-1",
    start: "2026-12-27T11:00:00+01:00",
    end: "2026-12-27T12:00:00+01:00",
    title: "Opening",
    subtitle: null,
    languages: ["en"],
    abstract: null,
    description: null,
    participants: [],
    url: "https://example.org/opening",
    room: { name: "access", slug: "access", guid: "room-access" },
    links: [],
    meta: { kind: "official" },
    ...overrides,
  };
}

/** A Schedule2 document. Overrides replace parts of its conference. */
export function sampleDocument(
  events: unknown[] = [sampleEvent()],
  conference: Record<string, unknown> = {},
) {
  return {
    schedule: {
      version: "1",
      conference: {
        title: "Congress",
        timeZone: { name: "Europe/Berlin" },
        days: [
          {
            index: 1,
            date: "2026-12-27",
            start: "2026-12-27T06:00:00+01:00",
            end: "2026-12-28T06:00:00+01:00",
          },
        ],
        tracks: [
          {
            name: "Hardware",
            slug: "hardware",
            colors: { light: "#c892d6", dark: "#402040" },
          },
        ],
        rooms: [
          {
            type: "LECTURE_HALL",
            name: "access",
            slug: "access",
            guid: "room-access",
          },
        ],
        ...conference,
      },
      events,
    },
  };
}

/** A parsed session without a room. */
export function sampleSession(overrides: Partial<Session> = {}): Session {
  return {
    id: "session",
    title: "Untitled",
    subtitle: null,
    abstract: null,
    description: {},
    start: 0,
    end: 1,
    roomId: null,
    place: null,
    kind: "official",
    people: [],
    languages: [],
    interpretations: [],
    track: null,
    url: null,
    links: [],
    recording: null,
    ...overrides,
  };
}

/** A parsed room that nothing links to the map. */
export function sampleRoom(overrides: Partial<Room> = {}): Room {
  return {
    id: "room",
    name: "Room",
    type: "OTHER",
    mapUrl: null,
    assemblyId: null,
    ...overrides,
  };
}

export function sampleSchedule(parts: Partial<Schedule>): Schedule {
  return {
    title: "Congress",
    timeZone: "Europe/Berlin",
    days: [],
    rooms: [],
    sessions: [],
    ...parts,
  };
}
