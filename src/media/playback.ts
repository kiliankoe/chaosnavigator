import type { AudioTrack } from "expo-video";
import { z } from "zod";
import type { IdStorage } from "@/stored-ids/stored-ids";
import { readJson, writeJson } from "@/stored-ids/stored-json";

const settingsSchema = z.object({
  /** 1 is the normal speed. */
  speed: z.number().positive(),
  /** Of the preferred interpretation, e.g. "de". Null for the original sound. */
  language: z.string().nullable(),
});

export type PlaybackSettings = z.infer<typeof settingsSchema>;

/** What someone chose in one video, for all videos. */
export function createPlayback(storage: IdStorage) {
  let settings = readJson(storage, settingsSchema) ?? {
    speed: 1,
    language: null,
  };

  return {
    current: () => settings,
    change(changed: Partial<PlaybackSettings>) {
      settings = { ...settings, ...changed };
      writeJson(storage, settings);
    },
  };
}

/** What to play of a video: never an interpretation nobody asked for. */
export function trackFor(
  tracks: AudioTrack[],
  language: string | null,
): AudioTrack | undefined {
  const original = tracks.find(({ isDefault }) => isDefault);
  if (language === null || original?.language === language) return original;
  return tracks.find((track) => track.language === language) ?? original;
}

/** What choosing a track says about the preferred language. */
export const languageOf = ({ language, isDefault }: AudioTrack) =>
  isDefault ? null : language;
