import * as SecureStore from "expo-secure-store";
import { useEffect, useSyncExternalStore } from "react";
import { useOnReturn } from "@/components/use-on-return";
import config from "@/config/config.json";
import { fileStorage } from "@/schedule/storage";
import { createAngel } from "./angel";

const KEY = "engelsystem-key";
// Keeps the key out of backups that are restored on another device.
const OPTIONS = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

export const angel = createAngel({
  urls: {
    shifts: `${config.engelsystemUrl}/shifts-json-export`,
    news: `${config.engelsystemUrl}/atom`,
  },
  keys: {
    read: () => SecureStore.getItemAsync(KEY),
    write: (key) => SecureStore.setItemAsync(KEY, key, OPTIONS),
    remove: () => SecureStore.deleteItemAsync(KEY),
  },
  storages: {
    shifts: fileStorage("shifts.txt"),
    news: fileStorage("news.txt"),
  },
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
