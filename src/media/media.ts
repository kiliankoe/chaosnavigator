import { z } from "zod";
import { listOf } from "@/schedule/lists";

export type Recording = {
  url: string;
  poster: string | null;
};

const picture = z.string().nullish().catch(null);

const fileSchema = z.object({
  mime_type: z.literal("video/mp4"),
  /** All languages of the file, e.g. "deu-eng-spa". */
  language: z.string().catch(""),
  high_quality: z.boolean().catch(false),
  recording_url: z.string(),
});

const recordingSchema = z.object({
  poster_url: picture,
  recordings: listOf(fileSchema),
});

/**
 * Reads one event of the media.ccc.de API and picks the file to play. Throws
 * when it has none.
 */
export function parseRecording(document: unknown): Recording {
  const { poster_url, recordings } = recordingSchema.parse(document);
  const score = ({ language, high_quality }: z.infer<typeof fileSchema>) =>
    2 * language.split("-").length + Number(high_quality);
  const [best] = recordings.sort((a, b) => score(b) - score(a));
  if (!best) throw new Error("The recording has no playable video");
  return { url: best.recording_url, poster: poster_url ?? null };
}

const conferenceSchema = z.object({ events: z.array(z.unknown()) });

const recordingsSchema = listOf(z.object({ guid: z.string() }));

/** Reads the IDs of the recorded sessions from the media.ccc.de API. */
export function parseRecordings(document: unknown): Set<string> {
  const { events } = conferenceSchema.parse(document);
  return new Set(recordingsSchema.parse(events).map(({ guid }) => guid));
}

export type Stream = {
  slug: string;
  name: string;
  /** Of the room in the schedule, if the stream belongs to one. */
  roomId: string | null;
  url: string;
  poster: string | null;
};

const streamRoomSchema = z.object({
  guid: z.string().nullish().catch(null),
  slug: z.string(),
  display: z.string(),
  poster: picture,
  streams: listOf(
    z.object({
      type: z.enum(["hls", "video"]),
      isTranslated: z.boolean().catch(false),
      urls: z.object({ hls: z.object({ url: z.string() }) }),
    }),
  ),
});

const streamsSchema = z.array(
  z.object({ groups: listOf(z.object({ rooms: listOf(streamRoomSchema) })) }),
);

/** Reads the list of live streams of streaming.media.ccc.de. */
export function parseStreams(document: unknown): Stream[] {
  return streamsSchema
    .parse(document)
    .flatMap(({ groups }) => groups)
    .flatMap(({ rooms }) => rooms)
    .flatMap(({ guid, slug, display, poster, streams }) => {
      const stream =
        streams.find(({ isTranslated }) => !isTranslated) ?? streams[0];
      return stream
        ? {
            slug,
            name: display,
            roomId: guid ?? null,
            url: stream.urls.hls.url,
            poster: poster ?? null,
          }
        : [];
    });
}

const reliveSchema = listOf(
  z.object({ guid: z.string(), playlist: z.string() }),
);

/**
 * Reads the list of raw recordings that exist minutes after a talk. The
 * addresses to play, by the ID of the session.
 */
export function parseRelive(document: unknown): Map<string, string> {
  return new Map(
    reliveSchema
      .parse(z.array(z.unknown()).parse(document))
      .map(({ guid, playlist }) => [
        guid,
        playlist.replace(/^\/\//, "https://"),
      ]),
  );
}
