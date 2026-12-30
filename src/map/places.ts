import type { Room } from "@/schedule/schedule";
import type { Place } from "./map";

/** The slug in a link to a place on c3nav, e.g. "xhain". */
export function slugOf(url: string, c3navUrl: string): string | null {
  try {
    const { host, pathname } = new URL(url);
    if (host !== new URL(c3navUrl).host) return null;
    const [, slug] = /^\/(?:embed\/)?l\/([^/]+)/.exec(pathname) ?? [];
    return slug ? decodeURIComponent(slug) : null;
  } catch {
    return null;
  }
}

const simplified = (name: string) =>
  name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** Where a room is, as well as the map knows. Returns a slug. */
export function placeOf(
  { id, name, mapUrl, assemblyId }: Room,
  places: Place[],
  c3navUrl: string,
): string | null {
  const linked = mapUrl && slugOf(mapUrl, c3navUrl);
  if (linked) return linked;

  const find = (matches: (place: Place) => boolean) =>
    places.find((place) => place.position && matches(place))?.slug;
  const simpleName = simplified(name);
  return (
    find(({ keywords }) => keywords.includes(id)) ??
    find(
      ({ title }) => simpleName !== "" && simplified(title) === simpleName,
    ) ??
    find(({ keywords }) => !!assemblyId && keywords.includes(assemblyId)) ??
    null
  );
}
