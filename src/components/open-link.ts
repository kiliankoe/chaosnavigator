import { Linking } from "react-native";

export async function openLink(url: string, base?: string | null) {
  try {
    await Linking.openURL(new URL(url, base || undefined).href);
  } catch {
    // The link is malformed, or there is no app for it.
  }
}
