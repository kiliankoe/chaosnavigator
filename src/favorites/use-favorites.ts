import { File, Paths } from "expo-file-system";
import { useSyncExternalStore } from "react";
import { createFavorites } from "./favorites";

const file = () => new File(Paths.document, "favorites.json");
// An interrupted write would cost all favorites, so they are written here and
// then moved. iOS removes the old file first, which can leave only this one.
const newFile = () => new File(Paths.document, "favorites.new.json");

const favorites = createFavorites({
  read() {
    const stored = [file(), newFile()].find(({ exists }) => exists);
    return stored?.textSync() ?? null;
  },
  write(content) {
    const temporary = newFile();
    temporary.writeSync(content);
    temporary.moveSync(file(), { overwrite: true });
  },
});

export const toggleFavorite = favorites.toggle;

/** The IDs of the favorite sessions. */
export function useFavorites(): ReadonlySet<string> {
  return useSyncExternalStore(favorites.subscribe, favorites.current);
}

/** Only renders again when this session changes, unlike `useFavorites`. */
export function useIsFavorite(id: string): boolean {
  return useSyncExternalStore(favorites.subscribe, () =>
    favorites.current().has(id),
  );
}
