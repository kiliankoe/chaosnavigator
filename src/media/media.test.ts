import * as fc from "fast-check";
import { expect, test } from "vitest";
import {
  parseRecording,
  parseRecordings,
  parseRelive,
  parseStreams,
} from "./media";

function file(
  name: string,
  language: string,
  high_quality = true,
  mime_type = "video/mp4",
) {
  return {
    mime_type,
    language,
    high_quality,
    recording_url: `https://example.org/${name}`,
  };
}

const otherFiles = [
  null,
  { ...file("", "deu-eng-spa-fra"), recording_url: undefined },
  file("eng-hd.mp4", "eng"),
  file("deu-hd.mp4", "deu"),
  file("deu-sd.mp4", "deu", false),
  file("all.webm", "deu-eng-spa-fra", true, "video/webm"),
  file("all.av1", "deu-eng-spa-fra", true, "video/webm;codecs=av01"),
  file("all.mp3", "deu-eng-spa-fra", false, "audio/mpeg"),
  file("all.vtt", "deu-eng-spa-fra", false, "text/vtt"),
];
const allSd = file("all-sd.mp4", "deu-eng-spa", false);
const allHd = file("all-hd.mp4", "deu-eng-spa");

test.each([
  ["high quality among files with all languages", [allSd, allHd], allHd],
  ["all languages over high quality", [allSd], allSd],
])("plays %s, in any order", (_, candidates, expected) => {
  const recordings = [...otherFiles, ...candidates];

  fc.assert(
    fc.property(
      fc.shuffledSubarray(recordings, { minLength: recordings.length }),
      (shuffled) => {
        expect(parseRecording({ guid: "talk", recordings: shuffled }).url).toBe(
          expected.recording_url,
        );
      },
    ),
  );
});

test.each([
  ["https://example.org/poster.jpg", "https://example.org/poster.jpg"],
  [null, null],
  [undefined, null],
])("reads the poster %s", (poster_url, poster) => {
  const recordings = [file("deu.mp4", "deu")];

  expect(parseRecording({ guid: "talk", poster_url, recordings })).toEqual({
    url: "https://example.org/deu.mp4",
    poster,
  });
});

test("rejects an event without a playable video", () => {
  const recordings = [file("deu.webm", "deu", true, "video/webm")];

  expect(() => parseRecording({ guid: "talk", recordings })).toThrow();
});

test("reads which sessions of a conference are recorded", () => {
  const events = [null, { title: "No guid" }, { guid: "talk" }];

  expect(parseRecordings({ events })).toEqual(new Set(["talk"]));
});

test.each([
  ["no document", null],
  ["no events", {}],
])("rejects a conference with %s", (_, document) => {
  expect(() => parseRecordings(document)).toThrow();
});

function stream(name: string, overrides: Record<string, unknown> = {}) {
  return {
    slug: name,
    type: "video",
    isTranslated: false,
    urls: { hls: { url: `https://example.org/${name}.m3u8` } },
    ...overrides,
  };
}

function streamRoom(slug: string, ...streams: unknown[]) {
  return { guid: null, slug, display: slug, poster: null, streams };
}

function streamConference(...groups: unknown[][]) {
  return { groups: groups.map((rooms) => ({ group: "Group", rooms })) };
}

const audio = stream("audio", { type: "audio" });
const translated = stream("translated", { isTranslated: true });

test("prefers the original picture over audio, translations and empty addresses", () => {
  const poster = "https://example.org/poster.jpg";

  expect(
    parseStreams([
      streamConference([
        {
          guid: "room-one",
          slug: "one",
          display: "Saal One",
          poster,
          streams: [
            audio,
            stream("empty", { type: "hls", urls: {} }),
            translated,
            stream("native"),
          ],
        },
      ]),
    ]),
  ).toEqual([
    {
      slug: "one",
      name: "Saal One",
      roomId: "room-one",
      url: "https://example.org/native.m3u8",
      poster,
    },
  ]);
});

test("lists the rooms with a picture of all groups and conferences", () => {
  const webm = { webm: { url: "https://example.org/native.webm" } };

  const streams = parseStreams([
    streamConference(
      [
        streamRoom("two", stream("two")),
        streamRoom("audio-only", audio),
        streamRoom("webm-only", stream("webm", { urls: webm })),
      ],
      [streamRoom("one", translated)],
    ),
    streamConference([streamRoom("elsewhere", stream("elsewhere"))]),
  ]);

  expect(streams).toMatchObject([
    { slug: "two", roomId: null, poster: null },
    { slug: "one", url: "https://example.org/translated.m3u8" },
    { slug: "elsewhere" },
  ]);
});

test("has no streams outside of events", () => {
  expect(parseStreams([])).toEqual([]);
});

test("reads the raw recordings that can be played", () => {
  expect(
    parseRelive([
      {
        guid: "talk",
        status: "recorded",
        playlist: "//cdn.c3voc.de/relive/40c3/3662/index.m3u8",
      },
      { guid: "later", status: "not_running" },
    ]),
  ).toEqual(
    new Map([["talk", "https://cdn.c3voc.de/relive/40c3/3662/index.m3u8"]]),
  );
});
