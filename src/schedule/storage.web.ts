import type { Storage } from "./download";

const CACHE = "documents";

/** Local storage is too small for the schedule, the cache is not. */
export function fileStorage(
  name: string,
): Storage & { remove(): Promise<void> } {
  const url = `/${CACHE}/${name}`;
  return {
    async read() {
      const response = await (await caches.open(CACHE)).match(url);
      if (!response) return null;
      return {
        etag: response.headers.get("ETag"),
        body: await response.text(),
      };
    },

    async write({ etag, body }) {
      const headers = etag ? { ETag: etag } : undefined;
      const cache = await caches.open(CACHE);
      await cache.put(url, new Response(body, { headers }));
    },

    async remove() {
      await (await caches.open(CACHE)).delete(url);
    },
  };
}
