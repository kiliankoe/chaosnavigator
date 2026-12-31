import type { z } from "zod";
import type { IdStorage } from "./stored-ids";

/** What was stored, or null when there is nothing usable. */
export function readJson<T>(
  storage: IdStorage,
  schema: z.ZodType<T>,
): T | null {
  try {
    return schema.parse(JSON.parse(storage.read() ?? "null"));
  } catch {
    return null;
  }
}

/** When it fails, the next change has to store this one as well. */
export function writeJson(storage: IdStorage, content: unknown) {
  try {
    storage.write(JSON.stringify(content));
  } catch {
    // The content still applies until the app is closed.
  }
}
