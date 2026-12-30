import { z } from "zod";

/** `read` returns null when nothing was stored. Both may throw. */
export type IdStorage = {
  read(): string | null;
  write(content: string): void;
  /** Reports changes by others, such as a second browser tab. */
  subscribe?(listener: () => void): void;
};

export type StoredIds = {
  /** A new object after each change only. */
  current(): ReadonlySet<string>;
  /** Adds the ID, or removes it if it is there already. */
  toggle(id: string): void;
  /** Adds those that are not there yet. */
  add(ids: string[]): void;
  /** Returns the function that ends the subscription. */
  subscribe(listener: () => void): () => void;
};

const storedSchema = z.array(z.string());

function load(storage: IdStorage): ReadonlySet<string> {
  try {
    return new Set(storedSchema.parse(JSON.parse(storage.read() ?? "[]")));
  } catch {
    return new Set();
  }
}

/**
 * Reads what was stored. Unreadable content counts as no IDs. When
 * storing a change fails, it still applies until the app is closed.
 */
export function createStoredIds(storage: IdStorage): StoredIds {
  let ids = load(storage);
  const listeners = new Set<() => void>();
  const change = (next: ReadonlySet<string>) => {
    ids = next;
    for (const listener of listeners) listener();
  };
  storage.subscribe?.(() => change(load(storage)));
  const store = (next: ReadonlySet<string>) => {
    try {
      storage.write(JSON.stringify([...next]));
    } catch {
      // The next change stores this one as well.
    }
    change(next);
  };

  return {
    current: () => ids,

    toggle(id) {
      const next = new Set(ids);
      if (!next.delete(id)) next.add(id);
      store(next);
    },

    add(added) {
      const next = new Set([...ids, ...added]);
      if (next.size > ids.size) store(next);
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
