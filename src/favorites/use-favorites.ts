import { useSyncExternalStore } from "react";
import { idStorage } from "@/stored-ids/storage";
import { createStoredIds } from "@/stored-ids/stored-ids";

const favorites = createStoredIds(idStorage("favorites"));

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
