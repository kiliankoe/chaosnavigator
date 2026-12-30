import { router } from "expo-router";
import { Linking, Platform } from "react-native";
import config from "@/config/config.json";

/** The address of a place on c3nav's website. */
export const addressOf = (slug: string) => `${config.c3navUrl}/l/${slug}/`;

/** The address of the way between two places on c3nav's website. */
export const addressOfRoute = (from: string, to: string) =>
  `${config.c3navUrl}/r/${from}/${to}/`;

/** Opens c3nav's website where the app has no map yet. */
export function showOnMap(slug: string) {
  if (Platform.OS !== "ios") {
    Linking.openURL(addressOf(slug));
    return;
  }
  router.navigate(
    { pathname: "/map/[place]", params: { place: slug } },
    { withAnchor: true },
  );
}

/**
 * Shows the way to a place on the map. Without a start, the sheet asks for it.
 * The number of a step moves the map there, also when tapped again.
 */
export function showRoute(place: string, from = "", step?: number) {
  router.navigate({
    pathname: "/map/[place]",
    params: {
      place,
      from,
      ...(step !== undefined && { step, tap: Date.now() }),
    },
  });
}
