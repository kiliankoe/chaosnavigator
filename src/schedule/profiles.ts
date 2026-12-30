import { z } from "zod";
import { listOf } from "./lists";

export type Profile = {
  avatar: string | null;
  /** Markdown. */
  biography: string | null;
  /** Their page in the Hub, which links in the biography are relative to. */
  url: string | null;
};

/** By the ID of a person. */
export type Profiles = Map<string, Profile>;

const personSchema = z.object({
  guid: z.string(),
  avatar: z
    .url({ protocol: /^https$/ })
    .nullish()
    .catch(null),
  biography: z.string().nullish().catch(null),
  url: z.string().nullish().catch(null),
});

const eventSchema = z.object({ persons: listOf(personSchema) });

const documentSchema = z.object({
  schedule: z.object({
    conference: z.object({
      days: z
        .array(z.object({ rooms: z.record(z.string(), listOf(eventSchema)) }))
        .min(1),
    }),
  }),
});

/**
 * Reads the people from the older schedule format
 * (https://c3voc.de/schedule/schema.json), as Schedule2 has only their names.
 *
 * Broken events and people are left out, and so are people without avatar and
 * biography. Throws when the document itself is unusable.
 */
export function parseProfiles(document: unknown): Profiles {
  const { days } = documentSchema.parse(document).schedule.conference;
  const profiles: Profiles = new Map();
  for (const { persons } of days.flatMap(({ rooms }) =>
    Object.values(rooms).flat(),
  )) {
    for (const { guid, avatar, biography, url } of persons) {
      if (!avatar && !biography?.trim()) continue;
      profiles.set(guid, {
        avatar: avatar ?? null,
        biography: biography?.trim() ? biography : null,
        url: url ?? null,
      });
    }
  }
  return profiles;
}
