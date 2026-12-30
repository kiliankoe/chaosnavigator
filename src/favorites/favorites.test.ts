import * as fc from "fast-check";
import { expect, test } from "vitest";
import { createFavorites, type FavoriteStorage } from "./favorites";

function storageWith(content: string | null): FavoriteStorage {
  let stored = content;
  return {
    read: () => stored,
    write: (next) => {
      stored = next;
    },
  };
}

// Few distinct IDs make removals likely, arbitrary ones cover characters that
// a storage format could trip over.
const togglesArbitrary = fc.array(
  fc.record({
    id: fc.oneof(fc.constantFrom("a", "b", "c"), fc.string()),
    restart: fc.boolean(),
  }),
  { maxLength: 12 },
);

test("remembers across restarts which sessions are favorites", async () => {
  await fc.assert(
    fc.property(togglesArbitrary, (toggles) => {
      const storage = storageWith(null);
      const expected = new Set<string>();
      let favorites = createFavorites(storage);
      expect(favorites.current()).toEqual(expected);

      for (const { id, restart } of toggles) {
        favorites.toggle(id);
        if (!expected.delete(id)) expected.add(id);

        expect(favorites.current()).toEqual(expected);
        const restarted = createFavorites(storage);
        expect(restarted.current()).toEqual(expected);
        if (restart) favorites = restarted;
      }
    }),
  );
});

test("gives subscribers a new set for each change only", () => {
  const favorites = createFavorites(storageWith(null));
  const seen: ReadonlySet<string>[] = [];
  const unsubscribe = favorites.subscribe(() => {
    seen.push(favorites.current());
  });

  const before = favorites.current();
  expect(favorites.current()).toBe(before);

  favorites.toggle("a");
  // React skips the update if the object stays the same.
  expect(favorites.current()).not.toBe(before);
  expect(favorites.current()).toBe(favorites.current());

  unsubscribe();
  favorites.toggle("b");
  expect(seen).toEqual([new Set(["a"])]);
});

test.each(["{", "{}"])(
  "starts without favorites when the stored content is unreadable: %s",
  (content) => {
    expect(createFavorites(storageWith(content)).current()).toEqual(new Set());
  },
);

test("works without a usable storage", () => {
  const favorites = createFavorites({
    read: () => {
      throw new Error("broken disk");
    },
    write: () => {
      throw new Error("full disk");
    },
  });
  const seen: ReadonlySet<string>[] = [];
  favorites.subscribe(() => {
    seen.push(favorites.current());
  });

  favorites.toggle("a");

  expect(favorites.current()).toEqual(new Set(["a"]));
  expect(seen).toEqual([new Set(["a"])]);
});

test("takes over what another browser tab stored", () => {
  let storedElsewhere = () => {};
  const storage: FavoriteStorage = {
    ...storageWith(null),
    subscribe: (listener) => {
      storedElsewhere = listener;
    },
  };
  const favorites = createFavorites(storage);
  const seen: ReadonlySet<string>[] = [];
  favorites.subscribe(() => {
    seen.push(favorites.current());
  });

  storage.write('["a"]');
  storedElsewhere();
  favorites.toggle("b");

  expect(seen).toEqual([new Set(["a"]), new Set(["a", "b"])]);
  expect(createFavorites(storage).current()).toEqual(new Set(["a", "b"]));
});
