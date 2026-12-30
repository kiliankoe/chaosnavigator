import { Linking, Platform } from "react-native";
import config from "@/config/config.json";
import { slugOf } from "@/map/places";
import { showOnMap } from "@/map/show-on-map";

/** Places on c3nav open in the app's own map. */
export async function openLink(url: string, base?: string | null) {
  try {
    const address = new URL(url, base || undefined).href;
    const slug = slugOf(address, config.c3navUrl);
    // Other platforms have no map yet.
    if (slug && Platform.OS === "ios") showOnMap(slug);
    else await Linking.openURL(address);
  } catch {
    // The link is malformed, or there is no app for it.
  }
}
