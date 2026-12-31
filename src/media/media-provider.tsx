import { type ReactNode, useCallback, useRef } from "react";
import config from "@/config/config.json";
import { source } from "@/config/source";
import { fromJson } from "@/schedule/download";
import { fileStorage } from "@/schedule/storage";
import { useDownload } from "@/schedule/use-download";
import { FloatingVideo } from "./floating-video";
import { parseRecordings, parseRelive, parseStreams } from "./media";
import { MediaContext } from "./use-media";

const MINUTE_MS = 60_000;

const streamStorage = fileStorage("streams.txt");
const recordingStorage = fileStorage("recordings.txt");
const reliveStorage = fileStorage("relive.txt");
const STREAM_RULE = { maxAge: 15 * MINUTE_MS };
// Nearly 1 MB.
const RECORDING_RULE = { maxAge: 60 * MINUTE_MS };
const RELIVE_RULE = { maxAge: 5 * MINUTE_MS };
const readStreams = fromJson(parseStreams);
const readRecordings = fromJson(parseRecordings);
const readRelive = fromJson(parseRelive);

/** Loads nothing by itself. The screens ask for the lists they show. */
export function MediaProvider({ children }: { children: ReactNode }) {
  const streams = useDownload(
    source(config.streamsUrl),
    streamStorage,
    readStreams,
    STREAM_RULE,
  );
  const recordings = useDownload(
    source(config.recordingsUrl),
    recordingStorage,
    readRecordings,
    RECORDING_RULE,
  );
  // Many rows ask for the list. A question during a request would repeat it when
  // it fails, without the growing wait.
  const { refresh } = recordings;
  const isAsking = useRef(false);
  const askForRecordings = useCallback(async () => {
    if (isAsking.current) return;
    isAsking.current = true;
    await refresh();
    isAsking.current = false;
  }, [refresh]);
  const relive = useDownload(
    source(config.reliveUrl),
    reliveStorage,
    readRelive,
    RELIVE_RULE,
  );

  return (
    <MediaContext
      value={{
        streams,
        recordings: { ...recordings, refresh: askForRecordings },
        relive,
      }}
    >
      <FloatingVideo>{children}</FloatingVideo>
    </MediaContext>
  );
}
