import { z } from "zod";
import { listOf } from "@/schedule/lists";

const linkSchema = z.object({ slug: z.string(), title: z.string() });

/** The facts that c3nav lists about a place, in its own words. */
export type Fact = {
  title: string;
  text: string;
  /** Set if the fact is another place. */
  slug: string | null;
};

const factSchema = z
  .tuple([
    z.string(),
    z.union([z.string().min(1), linkSchema, z.array(linkSchema).min(1)]),
  ])
  .transform(([title, value]): Fact[] => {
    if (typeof value === "string") return [{ title, text: value, slug: null }];
    return [value]
      .flat()
      .map((place) => ({ title, text: place.title, slug: place.slug }));
  });

/** Reads `/map/locations/{id}/display/`. Leaves out facts without a value. */
export function parseDetails(document: unknown) {
  const { external_url, display } = z
    .object({
      external_url: z
        .object({ title: z.string(), url: z.string() })
        .nullish()
        .catch(null),
      display: listOf(factSchema),
    })
    .parse(document);
  return { link: external_url ?? null, facts: display.flat() };
}

/** Reads `/map/locations/by-slug/{slug}/`. */
export function parseLocation(document: unknown) {
  const location = z
    .object({
      title: z.string(),
      subtitle: z.string(),
      space: z.number().nullish(),
      areas: z.array(z.number()).optional(),
      nearby: z.array(z.number()).optional(),
    })
    .parse(document);
  const here = [...(location.areas ?? []), location.space].filter(
    (id) => typeof id === "number",
  );
  return {
    title: location.title,
    subtitle: location.subtitle,
    /** IDs of the places around the point, the smaller ones first. */
    here,
    nearby: (location.nearby ?? []).filter((id) => !here.includes(id)),
  };
}
