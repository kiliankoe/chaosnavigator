import { useCallback, useRef, useState } from "react";
import { Platform } from "react-native";
import { download, loadStored, type Parse, type Storage } from "./download";

// Browsers would otherwise reuse a download for hours without asking the server.
const request: typeof fetch =
  Platform.OS === "web"
    ? (url, options) => fetch(url, { ...options, cache: "no-cache" })
    : fetch;

/** Starts empty. `load` reads the stored version, `refresh` a newer one. */
export function useDownload<T>(url: string, storage: Storage, parse: Parse<T>) {
  const [content, setContent] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);

  const etag = useRef<string | null>(null);
  const loading = useRef<Promise<void>>(null);
  const refreshing = useRef<Promise<void>>(null);
  const requested = useRef(false);

  const load = useCallback(() => {
    loading.current ??= loadStored(storage, parse).then((stored) => {
      if (!stored) return;
      etag.current = stored.etag;
      setContent(() => stored.content);
    });
    return loading.current;
  }, [storage, parse]);

  /** Resolves when the download has ended, successful or not. */
  const refresh = useCallback(() => {
    const run = async () => {
      await load();
      setFailed(false);

      let succeeded = false;
      // iOS suspends a download with the app. When it fails after the return,
      // the refresh requested by returning takes its place.
      while (requested.current && !succeeded) {
        requested.current = false;
        try {
          const update = await download(
            url,
            etag.current,
            storage,
            parse,
            request,
          );
          if (update) {
            etag.current = update.etag;
            setContent(() => update.content);
          }
          succeeded = true;
        } catch {
          // Tried again if requested meanwhile.
        }
      }
      setFailed(!succeeded);
      refreshing.current = null;
    };

    requested.current = true;
    refreshing.current ??= run();
    return refreshing.current;
  }, [url, storage, parse, load]);

  return { content, failed, load, refresh };
}
