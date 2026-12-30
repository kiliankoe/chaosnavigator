import { z } from "zod";

/** `read` returns null when nothing was stored. Both may throw. */
export type FavoriteStorage = {
  read(): string | null;
  write(content: string): void;
};

export type Favorites = {
  /** IDs of the favorite sessions. A new object after each change only. */
  current(): ReadonlySet<string>;
  /** Adds the session, or removes it if it is a favorite already. */
  toggle(id: string): void;
  /** Returns the function that ends the subscription. */
  subscribe(listener: () => void): () => void;
};

const storedSchema = z.array(z.string());

function load(storage: FavoriteStorage): ReadonlySet<string> {
  try {
    return new Set(storedSchema.parse(JSON.parse(storage.read() ?? "[]")));
  } catch {
    return new Set();
  }
}

/**
 * Reads what was stored. Unreadable content counts as no favorites. When
 * storing a change fails, it still applies until the app is closed.
 */
export function createFavorites(storage: FavoriteStorage): Favorites {
  let ids = load(storage);
  const listeners = new Set<() => void>();

  return {
    current: () => ids,

    toggle(id) {
      const next = new Set(ids);
      if (!next.delete(id)) next.add(id);
      ids = next;
      try {
        storage.write(JSON.stringify([...ids]));
      } catch {
        // The next change stores this one as well.
      }
      for (const listener of listeners) listener();
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
