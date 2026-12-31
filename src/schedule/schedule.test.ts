import { expect, test } from "vitest";
import { sampleDocument, sampleEvent } from "./sample";
import { parseSchedule } from "./schedule";

test("reads a session with all its details", () => {
  const schedule = parseSchedule(
    sampleDocument([
      sampleEvent({
        subtitle: "Doors open",
        abstract: "Short",
        description: { en: "**Long**", de: "**Lang**" },
        participants: [
          { role: "SPEAKER", guid: "p1", name: "Ada" },
          { role: "MODERATOR", guid: "p2", name: "Grace" },
        ],
        track: { slug: "hardware" },
        interpretations: ["de"],
        links: [
          { type: "RELATED", url: "https://example.org/a", title: "Slides" },
          { type: "WEB", url: "/b", title: "Relative to the session" },
          { type: "FEEDBACK", url: "/feedback", title: "Feedback" },
          { type: "WEB", url: "javascript:alert()", title: "No web page" },
        ],
      }),
    ]),
  );

  expect(schedule).toMatchObject({
    title: "Congress",
    timeZone: "Europe/Berlin",
    days: [
      {
        index: 1,
        start: Date.UTC(2026, 11, 27, 5),
        end: Date.UTC(2026, 11, 28, 5),
        midnight: Date.UTC(2026, 11, 26, 23),
      },
    ],
    rooms: [{ name: "access", type: "LECTURE_HALL" }],
    sessions: [
      {
        id: "event-1",
        title: "Opening",
        subtitle: "Doors open",
        abstract: "Short",
        description: { en: "**Long**", de: "**Lang**" },
        start: Date.UTC(2026, 11, 27, 10),
        end: Date.UTC(2026, 11, 27, 11),
        roomId: schedule.rooms[0]?.id,
        place: "access",
        kind: "official",
        people: [
          { id: "p1", name: "Ada" },
          { id: "p2", name: "Grace" },
        ],
        languages: ["en"],
        interpretations: ["de"],
        track: {
          name: "Hardware",
          color: expect.stringMatching(/^#(c892d6|402040)$/),
        },
        url: "https://example.org/opening",
        links: [
          { title: "Slides", url: "https://example.org/a" },
          { title: "Relative to the session", url: "https://example.org/b" },
        ],
      },
    ],
  });
});

test("reads a session without a room and optional fields", () => {
  const { sessions } = parseSchedule(
    sampleDocument([
      sampleEvent({
        room: null,
        location: { "@type": "Place", name: "By the fountain" },
      }),
    ]),
  );

  expect(sessions).toMatchObject([
    {
      roomId: null,
      place: "By the fountain",
      description: {},
      interpretations: [],
      track: null,
    },
  ]);
});

test("reads where rooms are on the map and whose they are", () => {
  const room = { type: "OTHER", name: "Room", slug: "room" };
  const link = (url: string) => ({ type: "RELATED", title: "Map", url });

  const { rooms } = parseSchedule(
    sampleDocument([], {
      rooms: [
        {
          ...room,
          guid: "linked",
          links: [
            link("no address"),
            link("https://notc3nav.de/l/a"),
            link("https://example.org/?map=40c3.c3nav.de"),
            link("https://40c3.c3nav.de/l/b"),
            link("https://c3nav.de/l/c"),
          ],
          parent: { type: "Assembly", guid: "assembly", name: "Village" },
        },
        { ...room, guid: "bare domain", links: [link("https://c3nav.de/l/c")] },
        { ...room, guid: "nulls", links: null, parent: null },
      ],
    }),
  );

  expect(rooms).toMatchObject([
    {
      id: "linked",
      mapUrl: "https://40c3.c3nav.de/l/b",
      assemblyId: "assembly",
    },
    { id: "bare domain", mapUrl: "https://c3nav.de/l/c", assemblyId: null },
    { id: "nulls", mapUrl: null, assemblyId: null },
  ]);
});

test("expects recordings only in rooms that record by default", () => {
  const room = (guid: string, features?: unknown) => ({
    type: "OTHER",
    name: guid,
    slug: guid,
    guid,
    features,
  });
  const rooms = [
    room("default", { recording: "RECORD_BY_DEFAULT" }),
    room("not by default", { recording: "NOT_RECORDED_BY_DEFAULT" }),
    room("impossible", { recording: "RECORDING_NOT_POSSIBLE" }),
    room("forbidden", { recording: "RECORDING_FORBIDDEN" }),
    room("no recording", {}),
    room("null", null),
    room("missing"),
  ];
  const recordingsWith = (flags?: string[]) =>
    parseSchedule(
      sampleDocument(
        [...rooms, null].map((room) => sampleEvent({ room, flags })),
        { rooms },
      ),
    ).sessions.map((session) => session.recording);
  const others = Array(rooms.length).fill(null);

  expect(recordingsWith()).toEqual(["expected", ...others]);
  expect(recordingsWith(["SELF_ORGANIZED"])).toEqual(["expected", ...others]);
  expect(recordingsWith(["DO_NOT_RECORD"])).toEqual(["refused", ...others]);
});

test("leaves out broken parts and keeps the rest", () => {
  const { rooms, sessions } = parseSchedule(
    sampleDocument(
      [
        sampleEvent({ guid: "no-title", title: undefined }),
        sampleEvent({ guid: "bad-time", start: "soon" }),
        sampleEvent({ guid: "wrong-year", end: "2027-12-27T12:00:00+01:00" }),
        null,
        sampleEvent({ guid: "broken-track", track: { slug: "broken" } }),
        sampleEvent({
          guid: "broken-room",
          room: { name: "Broken", slug: "broken", guid: "room-broken" },
        }),
        sampleEvent({ guid: "unknown-kind", meta: { kind: "new" } }),
        sampleEvent({
          guid: "broken-people",
          participants: [
            { name: "No guid" },
            { guid: "no-name" },
            { guid: "p1", name: "Ada" },
          ],
        }),
      ],
      {
        tracks: [{ slug: "broken" }],
        rooms: [
          { guid: "room-broken" },
          {
            type: "STAGE",
            name: "access",
            slug: "access",
            guid: "room-access",
          },
        ],
      },
    ),
  );

  expect(rooms.map((room) => room.name)).toEqual(["access"]);
  expect(sessions).toMatchObject([
    { id: "broken-track", track: null },
    { id: "broken-room" },
    { id: "unknown-kind" },
    { id: "broken-people", people: [{ id: "p1", name: "Ada" }] },
  ]);
});

test.each([
  ["no document", null],
  ["no conference", { schedule: { events: [] } }],
  // A changed format must not replace a good schedule with an empty one.
  ["only broken sessions", sampleDocument([sampleEvent({ start: "soon" })])],
  [
    "an unknown time zone",
    sampleDocument([], { timeZone: { name: "Moon/Crater" } }),
  ],
  ["no days", sampleDocument([], { days: [] })],
  [
    "a day with an invalid time",
    sampleDocument([], {
      days: [{ index: 1, start: "soon", end: "2026-12-28T06:00:00+01:00" }],
    }),
  ],
])("rejects %s", (_, document) => {
  // A parser that rejects everything must not pass.
  expect(() => parseSchedule(sampleDocument())).not.toThrow();
  expect(() => parseSchedule(document)).toThrow();
});
