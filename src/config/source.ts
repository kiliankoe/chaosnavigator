import Constants from "expo-constants";
import { Platform } from "react-native";

/** Development can use the recorded congress data, see .env.example. */
export const isRecorded = __DEV__ && process.env.EXPO_PUBLIC_RECORDED === "1";

// The development server has the recordings, and any device reaches it.
const server =
  Platform.OS === "web" ? "" : `http://${Constants.expoConfig?.hostUri}`;

/** Where to download an address from. */
export function source(url: string): string {
  return isRecorded ? url.replace(/^https:\/\//, `${server}/recorded/`) : url;
}
