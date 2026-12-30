import { fromJson } from "@/schedule/download";
import type { Place } from "./map";
import { parseRoute } from "./route";
import { findPlace, isPoint } from "./selection";
import { useAnswer } from "./use-answer";

const readRoute = fromJson(parseRoute);

/** The way between two places or points, once both are known. */
export function useRoute(
  from: string | undefined,
  to: string | undefined,
  places: Place[] | null,
) {
  // c3nav takes the ID of a place, or the name of a point.
  const idOf = (slug: string) => findPlace(slug, places ?? [])?.id ?? slug;
  // Only points can be sent without knowing the places.
  const isKnown = from && to && (places || (isPoint(from) && isPoint(to)));
  return useAnswer(
    isKnown ? "/routing/route/" : null,
    readRoute,
    from && to
      ? JSON.stringify({ origin: idOf(from), destination: idOf(to) })
      : undefined,
  );
}
