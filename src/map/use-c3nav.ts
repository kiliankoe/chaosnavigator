import { useMemo } from "react";
import config from "@/config/config.json";
import type { Parse } from "@/schedule/download";
import { useAnswer } from "@/schedule/use-answer";
import { C3NAV_OPTIONS } from "./c3nav";

/** Asks c3nav about a place or a route, or nothing without a path. */
export function useC3nav<T>(
  path: string | null,
  parse: Parse<T>,
  body?: string,
) {
  const options = useMemo(
    () => ({
      headers: {
        ...C3NAV_OPTIONS.headers,
        ...(body && { "Content-Type": "application/json" }),
      },
      credentials: C3NAV_OPTIONS.credentials,
      ...(body && { method: "POST", body }),
    }),
    [body],
  );
  // Not from the recordings, since there are too many places to record.
  return useAnswer(path && `${config.c3navUrl}/api/v2${path}`, parse, options);
}
