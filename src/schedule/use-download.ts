import { useCallback, useRef, useState } from "react";
import { Platform } from "react-native";
import { download, loadStored, type Parse, type Storage } from "./download";
import { limiter } from "./limiter";
import type { RequestRule } from "./request-limiter";

// Browsers would otherwise reuse a download for hours without asking the server.
const request: typeof fetch =
  Platform.OS === "web"
    ? (url, options) => fetch(url, { ...options, cache: "no-cache" })
    : fetch;

/**
 * Starts empty. `load` reads the stored version, `refresh` a newer one if a
 * request is due. `retry` asks the server in any case.
 */
export function useDownload<T>(
  url: string,
  storage: Storage,
  parse: Parse<T>,
  { maxAge, version }: RequestRule,
  options?: RequestInit & { timeoutMs?: number },
) {
  const [content, setContent] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);

  const etag = useRef<string | null>(null);
  const hasContent = useRef(false);
  const loading = useRef<Promise<void>>(null);
  const refreshing = useRef<Promise<void>>(null);
  const requested = useRef(false);
  const forced = useRef(false);

  const load = useCallback(() => {
    loading.current ??= loadStored(storage, parse).then((stored) => {
      if (!stored) return;
      etag.current = stored.etag;
      hasContent.current = true;
      setContent(() => stored.content);
    });
    return loading.current;
  }, [storage, parse]);

  /** Resolves when the download has ended, successful or not. */
  const refresh = useCallback(() => {
    const send = async () => {
      const update = await download(
        url,
        etag.current,
        storage,
        parse,
        (address, init) =>
          request(address, {
            ...options,
            ...init,
            headers: { ...options?.headers, ...init?.headers },
          }),
        options?.timeoutMs,
      );
      if (!update) return;
      etag.current = update.etag;
      hasContent.current = true;
      setContent(() => update.content);
    };

    const run = async () => {
      await load();
      setFailed(false);

      let error: string | null = null;
      let wasSent = false;
      // iOS suspends a download with the app. When it fails after the return,
      // the refresh requested by returning takes its place.
      do {
        const force = forced.current || wasSent;
        requested.current = false;
        forced.current = false;
        wasSent = false;
        error = await limiter.run(
          url,
          { maxAge, version, isMissing: !hasContent.current },
          () => {
            wasSent = true;
            return send();
          },
          force,
        );
      } while (
        requested.current &&
        (wasSent ? error !== null : forced.current)
      );
      // What was asked for during the last request is answered by it.
      forced.current = false;
      setFailed(error !== null);
      refreshing.current = null;
    };

    requested.current = true;
    refreshing.current ??= run();
    return refreshing.current;
  }, [url, storage, parse, maxAge, version, options, load]);

  const retry = useCallback(() => {
    forced.current = true;
    return refresh();
  }, [refresh]);

  return { content, failed, load, refresh, retry };
}
