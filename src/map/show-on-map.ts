import { router } from "expo-router";
import { Linking, Platform } from "react-native";
import config from "@/config/config.json";

/** The address of a place on c3nav's website. */
export const addressOf = (slug: string) => `${config.c3navUrl}/l/${slug}/`;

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
