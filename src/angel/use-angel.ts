import * as SecureStore from "expo-secure-store";
import { useEffect, useSyncExternalStore } from "react";
import { useOnReturn } from "@/components/use-on-return";
import config from "@/config/config.json";
import { isRecorded, source } from "@/config/source";
import { limiter } from "@/schedule/limiter";
import { fileStorage } from "@/schedule/storage";
import { createAngel } from "./angel";

// Keeps the real key from the development server, and the real content.
const PREFIX = isRecorded ? "recorded-" : "";
const KEY = `${PREFIX}engelsystem-key`;
const engelsystem = source(config.engelsystemUrl);
// Keeps the key out of backups that are restored on another device.
const OPTIONS = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

export const angel = createAngel({
  urls: {
    shifts: `${engelsystem}/shifts-json-export`,
    news: `${engelsystem}/atom`,
  },
  keys: {
    read: () => SecureStore.getItemAsync(KEY),
    write: (key) => SecureStore.setItemAsync(KEY, key, OPTIONS),
    remove: () => SecureStore.deleteItemAsync(KEY),
  },
  storages: {
    shifts: fileStorage(`${PREFIX}shifts.txt`),
    news: fileStorage(`${PREFIX}news.txt`),
  },
  limiter,
  fetch: (...request) => fetch(...request),
});

export function useAngel() {
  return useSyncExternalStore(angel.subscribe, angel.current);
}

/** Keeps shifts and news up to date. For the root of the app. */
export function useAngelUpdates() {
  useEffect(() => {
    angel.load().then(() => angel.refresh());
  }, []);
  useOnReturn(angel.refresh);
}
