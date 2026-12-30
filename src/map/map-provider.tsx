import { type ReactNode, useCallback, useEffect } from "react";
import { z } from "zod";
import config from "@/config/config.json";
import { source } from "@/config/source";
import { fromJson, type Parse, type Storage } from "@/schedule/download";
import { fileStorage } from "@/schedule/storage";
import { useDownload } from "@/schedule/use-download";
import { C3NAV_OPTIONS } from "./c3nav";
import { parseBounds, parseLevels, parsePlaces, parseSettings } from "./map";
import { MapContext } from "./use-map";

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
const PLACES = document("/map/locations/", "map-locations.txt", parsePlaces);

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
    C3NAV_OPTIONS,
  );
  useEffect(() => {
    load();
  }, [load]);
  return { content, failed, refresh, retry };
}

/**
 * Holds the map for all screens. Only loads what is stored, until a screen asks
 * for more with `refresh`.
 */
export function MapProvider({ children }: { children: ReactNode }) {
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
    C3NAV_OPTIONS,
  );
  const settings = useDocument(SETTINGS, version);
  const bounds = useDocument(BOUNDS, version);
  const levels = useDocument(LEVELS, version);
  const places = useDocument(PLACES, version);

  const { refresh: refreshSettings } = settings;
  const { refresh: refreshBounds } = bounds;
  const { refresh: refreshLevels } = levels;
  const { refresh: refreshPlaces } = places;
  const refresh = useCallback(() => {
    refreshVersion();
    // Without a version, c3nav cannot be reached or has no map yet.
    if (!version) return;
    refreshSettings();
    refreshBounds();
    refreshLevels();
    refreshPlaces();
  }, [
    version,
    refreshVersion,
    refreshSettings,
    refreshBounds,
    refreshLevels,
    refreshPlaces,
  ]);

  const missing = [settings, bounds, levels].filter(({ content }) => !content);

  return (
    <MapContext
      value={{
        map:
          version && settings.content && bounds.content && levels.content
            ? {
                version,
                settings: settings.content,
                bounds: bounds.content,
                levels: levels.content,
              }
            : null,
        places: places.content,
        placesFailed: version ? places.failed : versionFailed,
        failed: version ? missing.some(({ failed }) => failed) : versionFailed,
        refresh,
        retry: () => {
          if (!version) retryVersion();
          for (const document of [settings, bounds, levels, places]) {
            if (version && !document.content) document.retry();
          }
        },
      }}
    >
      {children}
    </MapContext>
  );
}
