import { parseSchedule, type Schedule } from "./schedule";

/** The last good download, exactly as the server sent it. */
export type StoredSchedule = { etag: string | null; body: string };

export type ScheduleStorage = {
  read(): Promise<StoredSchedule | null>;
  write(schedule: StoredSchedule): Promise<void>;
};

export type ScheduleVersion = { etag: string | null; schedule: Schedule };

/** Reads the stored schedule. Null when there is none or it is unreadable. */
export async function loadStoredSchedule(
  storage: ScheduleStorage,
): Promise<ScheduleVersion | null> {
  try {
    const stored = await storage.read();
    if (!stored) return null;
    return {
      etag: stored.etag,
      schedule: parseSchedule(JSON.parse(stored.body)),
    };
  } catch {
    return null;
  }
}

// Long enough for the 1.3 MB of a compressed schedule over a crowded WiFi.
const TIMEOUT_MS = 3 * 60_000;

/**
 * Downloads the schedule if it differs from the version with the given ETag,
 * and stores it.
 *
 * Returns null when it did not change. Rejects when the download fails, takes
 * too long or is unusable, and leaves the stored version untouched then.
 */
export async function refreshSchedule(
  url: string,
  etag: string | null,
  storage: ScheduleStorage,
  fetch: typeof globalThis.fetch,
): Promise<ScheduleVersion | null> {
  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      headers: etag ? { "If-None-Match": etag } : {},
      signal: abort.signal,
    });
    if (response.status === 304) return null;
    if (!response.ok) throw new Error(`Download failed: ${response.status}`);

    const body = await response.text();
    const update = {
      etag: response.headers.get("ETag"),
      schedule: parseSchedule(JSON.parse(body)),
    };
    // Without space to store it, the schedule is still worth showing.
    await storage.write({ etag: update.etag, body }).catch(() => undefined);
    return update;
  } finally {
    clearTimeout(timeout);
  }
}
