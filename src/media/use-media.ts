import { createContext, use, useCallback, useEffect } from "react";
import { useOnReturn } from "@/components/use-on-return";
import config from "@/config/config.json";
import { source } from "@/config/source";
import { fromJson } from "@/schedule/download";
import type { Session } from "@/schedule/schedule";
import { useAnswer } from "@/schedule/use-answer";
import { parseRecording, type Stream } from "./media";

export type List<T> = {
  content: T | null;
  /** The last download failed. An older list may still be available. */
  failed: boolean;
  refresh: () => Promise<void>;
  retry: () => Promise<void>;
};

type Media = {
  streams: List<Stream[]>;
  recordings: List<Set<string>>;
  relive: List<Map<string, string>>;
};

export const MediaContext = createContext<Media | null>(null);

/** Keeps a list up to date, but only while it is needed. */
function useList<K extends keyof Media>(name: K, isNeeded: boolean): Media[K] {
  const media = use(MediaContext);
  if (!media) throw new Error("Lists of videos need a MediaProvider");
  const { refresh } = media[name];
  const update = useCallback(() => {
    if (isNeeded) refresh();
  }, [isNeeded, refresh]);
  useEffect(update, [update]);
  useOnReturn(update);

  return media[name];
}

/** The live streams. Empty outside of the event. */
export const useStreams = (isNeeded: boolean) => useList("streams", isNeeded);

/** Whether to point out that there is a recording of an ended session. */
export function useHasRecording(
  { id, end, recording }: Session,
  now: number,
): boolean {
  const canExist = recording === "expected" && end <= now;
  const { content } = useList("recordings", canExist);
  return canExist && content?.has(id) === true;
}

/** The raw recordings, which exist minutes after a session. */
export const useRelive = (isNeeded: boolean) => useList("relive", isNeeded);

const readRecording = fromJson(parseRecording);

/** The published recording of a session, or nothing without its ID. */
export const useRecording = (id: string | null) =>
  useAnswer(id && source(`${config.recordingUrl}/${id}`), readRecording);
