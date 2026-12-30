/** The last good download, exactly as the server sent it. */
export type Stored = { etag: string | null; body: string };

export type Storage = {
  read(): Promise<Stored | null>;
  write(stored: Stored): Promise<void>;
};

/** Reads the body of a download, and throws when it is unusable. */
export type Parse<T> = (body: string) => T;

export function fromJson<T>(parse: (document: unknown) => T): Parse<T> {
  return (body) => parse(JSON.parse(body));
}

export type Version<T> = { etag: string | null; content: T };

/** Reads the stored version. Null when there is none or it is unreadable. */
export async function loadStored<T>(
  storage: Storage,
  parse: Parse<T>,
): Promise<Version<T> | null> {
  try {
    const stored = await storage.read();
    if (!stored) return null;
    return { etag: stored.etag, content: parse(stored.body) };
  } catch {
    return null;
  }
}

// Long enough for the 1.3 MB of a compressed schedule over a crowded WiFi.
const TIMEOUT_MS = 3 * 60_000;

/**
 * Downloads a document if it differs from the version with the given ETag, and
 * stores it.
 *
 * Returns null when it did not change. Rejects when the download fails, takes
 * too long or is unusable, and leaves the stored version untouched then.
 */
export async function download<T>(
  url: string,
  etag: string | null,
  storage: Storage,
  parse: Parse<T>,
  fetch: typeof globalThis.fetch,
  timeoutMs = TIMEOUT_MS,
): Promise<Version<T> | null> {
  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(), timeoutMs);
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
      content: parse(body),
    };
    // Without space to store it, the content is still worth showing.
    await storage.write({ etag: update.etag, body }).catch(() => undefined);
    return update;
  } finally {
    clearTimeout(timeout);
  }
}
