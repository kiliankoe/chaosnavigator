import { z } from "zod";
import { fromJson, loadStored, type Storage } from "./download";

export type RequestRule = {
  /** How long an answer counts as fresh. */
  maxAge: number;
  /** An answer only counts as fresh for the version it was requested for. */
  version?: string;
  /** Nothing is stored, so that even a fresh answer has to be repeated. */
  isMissing?: boolean;
};

export type RequestLimiter = {
  /**
   * Sends a request only if it is due: when the last answer is no longer fresh,
   * or, after failures, when a waiting time has passed that doubles with each
   * failure. That is never longer than an answer counts as fresh. `force` sends
   * it in any case, for when someone asks for it.
   *
   * Resolves to the error message of the last request that was sent, also
   * before the app started, or to null if it succeeded.
   */
  run(
    name: string,
    rule: RequestRule,
    request: () => Promise<unknown>,
    force?: boolean,
  ): Promise<string | null>;
};

export const MIN_WAIT_MS = 30_000;
export const MAX_WAIT_MS = 60 * 60_000;

const recordSchema = z.object({
  /** When the last request ended. */
  endedAt: z.number(),
  /** What the last answer was requested for. */
  version: z.string().optional(),
  /** In a row, up to now. */
  failures: z.number(),
  error: z.string().nullable(),
});
type RequestRecord = z.infer<typeof recordSchema>;

const parseRecords = fromJson(
  z.array(z.tuple([z.string(), recordSchema])).parse,
);

function isDue(
  { endedAt, version, failures }: RequestRecord,
  rule: RequestRule,
  now: number,
): boolean {
  // The clock can have been set back.
  const isWithin = (duration: number) =>
    endedAt <= now && now - endedAt < duration;

  if (failures > 0) {
    const longest = Math.min(Math.max(rule.maxAge, MIN_WAIT_MS), MAX_WAIT_MS);
    const wait = Math.min(MIN_WAIT_MS * 2 ** (failures - 1), longest);
    return !isWithin(wait);
  }
  return (
    rule.isMissing === true ||
    version !== rule.version ||
    !isWithin(rule.maxAge)
  );
}

/** Keeps the load on other people's servers low, also across app starts. */
export function createRequestLimiter(
  storage: Storage,
  now: () => number,
): RequestLimiter {
  let loading: Promise<Map<string, RequestRecord>> | null = null;
  const load = async () => {
    const stored = await loadStored(storage, parseRecords);
    return new Map(stored?.content);
  };

  // One after the other, so that an older state cannot overwrite a newer one.
  let writing = Promise.resolve();
  const save = (records: Map<string, RequestRecord>) => {
    writing = writing
      .then(() =>
        storage.write({ etag: null, body: JSON.stringify([...records]) }),
      )
      // Without space to store them, they still count until the app ends.
      .catch(() => undefined);
    return writing;
  };

  return {
    async run(name, rule, request, force = false) {
      loading ??= load();
      const records = await loading;
      const before = records.get(name);
      if (before && !force && !isDue(before, rule, now())) {
        return before.error;
      }

      let error: string | null = null;
      try {
        await request();
      } catch (reason) {
        error = reason instanceof Error ? reason.message : String(reason);
      }
      records.set(name, {
        endedAt: now(),
        version: rule.version,
        failures: error === null ? 0 : (records.get(name)?.failures ?? 0) + 1,
        error,
      });
      await save(records);
      return error;
    },
  };
}
