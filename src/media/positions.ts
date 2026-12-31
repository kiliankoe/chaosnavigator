import { z } from "zod";
import type { IdStorage } from "@/stored-ids/stored-ids";
import { readJson, writeJson } from "@/stored-ids/stored-json";

export type Positions = {
  /** Where to continue a video, in seconds. 0 without a stored position. */
  get(id: string): number;
  /** Keeps where someone is in a video. All in seconds. */
  remember(id: string, position: number, duration: number): void;
};

const START_SECONDS = 10;
const END_SECONDS = 30;

const storedSchema = z.record(z.string(), z.number());

/** Videos that were hardly started or seen to the end start over. */
export function createPositions(storage: IdStorage): Positions {
  const positions = new Map(
    Object.entries(readJson(storage, storedSchema) ?? {}),
  );

  return {
    get: (id) => positions.get(id) ?? 0,

    remember(id, position, duration) {
      const hasEnded = duration > 0 && position > duration - END_SECONDS;
      if (position < START_SECONDS || hasEnded) {
        if (!positions.delete(id)) return;
      } else positions.set(id, position);
      writeJson(storage, Object.fromEntries(positions));
    },
  };
}
