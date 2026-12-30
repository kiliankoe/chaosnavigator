import { z } from "zod";

/** Milliseconds since the epoch, from the way the Engelsystem writes a time. */
export const time = z.iso
  .datetime({ offset: true })
  .transform((iso) => Date.parse(iso));
