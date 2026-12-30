import { z } from "zod";
import { listOf } from "@/schedule/lists";

export type Shift = {
  id: string;
  /** The type for shifts without a title. */
  title: string;
  type: string;
  /** Markdown, first about the type of shift, then about this one. */
  descriptions: string[];
  /** The angel's own note. */
  comment: string | null;
  /** Milliseconds since the epoch. */
  start: number;
  end: number;
  place: string;
  mapUrl: string | null;
  url: string;
};

const time = z.iso
  .datetime({ offset: true })
  .transform((iso) => Date.parse(iso));

// The export has more fields, but only promises to keep these.
const shiftSchema = z
  .object({
    SID: z.number(),
    title: z.string(),
    description: z.string(),
    shifttype_name: z.string(),
    shifttype_description: z.string(),
    Comment: z.string(),
    Name: z.string(),
    map_url: z.string(),
    link: z.string(),
    start_date: time,
    end_date: time,
  })
  .refine(({ start_date, end_date }) => start_date < end_date)
  .transform(
    (shift): Shift => ({
      id: String(shift.SID),
      title: shift.title || shift.shifttype_name,
      type: shift.shifttype_name,
      descriptions: [shift.shifttype_description, shift.description].filter(
        Boolean,
      ),
      comment: shift.Comment || null,
      start: shift.start_date,
      end: shift.end_date,
      place: shift.Name,
      mapUrl: shift.map_url || null,
      url: shift.link,
    }),
  );

/** Reads the shift export. A broken shift is left out. */
export function parseShifts(document: unknown): Shift[] {
  const entries = z.array(z.unknown()).parse(document);
  const shifts = listOf(shiftSchema).parse(entries);
  if (shifts.length === 0 && entries.length > 0) {
    throw new Error("The export has shifts, but none is readable");
  }
  return shifts;
}
