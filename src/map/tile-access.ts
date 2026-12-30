import config from "@/config/config.json";
import { limiter } from "@/schedule/limiter";
import { C3NAV_OPTIONS } from "./c3nav";

// Not from the recordings, since the tiles are not recorded either.
const url = `${config.c3navUrl}/api/v2/updates/fetch/`;

// c3nav grants a minute.
const MAX_AGE_MS = 45_000;

let isGranted = false;
let asking: Promise<boolean> | null = null;

/**
 * Asks c3nav for the cookie that opens the tiles of restricted levels. The
 * system keeps it and sends it along with the tiles. Resolves to whether it is
 * there.
 */
export function openRestrictedTiles(): Promise<boolean> {
  asking ??= limiter
    .run(
      `${url}#cookie`,
      // The cookie does not outlive the app.
      { maxAge: MAX_AGE_MS, isMissing: !isGranted },
      async () => {
        const response = await fetch(url, {
          headers: C3NAV_OPTIONS.headers,
          credentials: "include",
          cache: "no-store",
          signal: AbortSignal.timeout(30_000),
        });
        if (!response.ok) throw new Error(`Status ${response.status}`);
        isGranted = true;
      },
    )
    .then((error) => {
      asking = null;
      return error === null;
    });
  return asking;
}
