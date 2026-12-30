import { useCallback, useEffect } from "react";
import { z } from "zod";
import { useOnReturn } from "@/components/use-on-return";
import config from "@/config/config.json";
import { source } from "@/config/source";
import { fromJson, type Parse, type Storage } from "@/schedule/download";
import { fileStorage } from "@/schedule/storage";
import { useDownload } from "@/schedule/use-download";
import { parseBounds, parseLabels, parseLevels, parseSettings } from "./map";

const OPTIONS = {
  // c3nav's own key for guests.
  headers: { "X-API-Key": "anonymous" },
  // Asking for the version sets a cookie that would change what the tiles show
  // for a minute.
  credentials: "omit",
  timeoutMs: 30_000,
} as const;

const VERSION_MAX_AGE_MS = 60 * 60_000;

type Document<T> = { url: string; storage: Storage; parse: Parse<T> };

function document<T>(
  path: string,
  name: string,
  parse: (document: unknown) => T,
): Document<T> {
  return {
    url: source(`${config.c3navUrl}/api/v2${path}`),
    storage: fileStorage(name),
    parse: fromJson(parse),
  };
}

const VERSION = document(
  "/updates/fetch/",
  "map-version.txt",
  // The last update that c3nav has drawn. Its ETags follow every edit instead.
  (updates) =>
    z.object({ last_map_update: z.string() }).parse(updates).last_map_update,
);
const SETTINGS = document("/map/settings/", "map-settings.txt", parseSettings);
const BOUNDS = document("/map/bounds/", "map-bounds.txt", parseBounds);
const LEVELS = document("/mapdata/levels/", "map-levels.txt", parseLevels);
const LABELS = document("/map/locations/", "map-locations.txt", parseLabels);

/** Asks the server once per version of the map. */
function useDocument<T>(
  { url, storage, parse }: Document<T>,
  version: string | null,
) {
  const { content, failed, load, refresh, retry } = useDownload(
    url,
    storage,
    parse,
    { maxAge: Number.POSITIVE_INFINITY, version: version ?? undefined },
    OPTIONS,
  );
  useEffect(() => {
    load();
  }, [load]);
  return { content, failed, refresh, retry };
}

/**
 * The map is null until there is enough to draw it. Labels may follow later.
 * Only asks c3nav for something while the map is visible.
 */
export function useMap(isVisible: boolean) {
  const {
    content: version,
    failed: versionFailed,
    refresh: refreshVersion,
    retry: retryVersion,
  } = useDownload(
    VERSION.url,
    VERSION.storage,
    VERSION.parse,
    { maxAge: VERSION_MAX_AGE_MS },
    OPTIONS,
  );
  const settings = useDocument(SETTINGS, version);
  const bounds = useDocument(BOUNDS, version);
  const levels = useDocument(LEVELS, version);
  const labels = useDocument(LABELS, version);

  const { refresh: refreshSettings } = settings;
  const { refresh: refreshBounds } = bounds;
  const { refresh: refreshLevels } = levels;
  const { refresh: refreshLabels } = labels;
  const refresh = useCallback(() => {
    if (!isVisible) return;
    refreshVersion();
    // Without a version, c3nav cannot be reached or has no map yet.
    if (!version) return;
    refreshSettings();
    refreshBounds();
    refreshLevels();
    refreshLabels();
  }, [
    isVisible,
    version,
    refreshVersion,
    refreshSettings,
    refreshBounds,
    refreshLevels,
    refreshLabels,
  ]);
  useEffect(refresh, [refresh]);
  useOnReturn(refresh);

  const missing = [settings, bounds, levels].filter(({ content }) => !content);

  return {
    map:
      version && settings.content && bounds.content && levels.content
        ? {
            version,
            settings: settings.content,
            bounds: bounds.content,
            levels: levels.content,
            labels: labels.content ?? [],
          }
        : null,
    failed: version ? missing.some(({ failed }) => failed) : versionFailed,
    retry: () => {
      if (!version) retryVersion();
      else for (const document of missing) document.retry();
    },
  };
}
