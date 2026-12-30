import * as fc from "fast-check";
import { expect, test } from "vitest";
import { createStoredIds, type IdStorage } from "./stored-ids";

function storageWith(content: string | null): IdStorage {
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
const idArbitrary = fc.oneof(fc.constantFrom("a", "b", "c"), fc.string());
const changesArbitrary = fc.array(
  fc.record({
    change: fc.oneof(
      fc.record({ toggle: idArbitrary }),
      fc.record({ add: fc.array(idArbitrary, { maxLength: 4 }) }),
    ),
    restart: fc.boolean(),
  }),
  { maxLength: 12 },
);

test("remembers toggled and added IDs across restarts", async () => {
  await fc.assert(
    fc.property(changesArbitrary, (changes) => {
      const storage = storageWith(null);
      const expected = new Set<string>();
      let stored = createStoredIds(storage);
      expect(stored.current()).toEqual(expected);

      for (const { change, restart } of changes) {
        if ("add" in change) {
          stored.add(change.add);
          for (const id of change.add) expected.add(id);
        } else {
          stored.toggle(change.toggle);
          if (!expected.delete(change.toggle)) expected.add(change.toggle);
        }

        expect(stored.current()).toEqual(expected);
        const restarted = createStoredIds(storage);
        expect(restarted.current()).toEqual(expected);
        if (restart) stored = restarted;
      }
    }),
  );
});

test("gives subscribers a new set for each change only", () => {
  const stored = createStoredIds(storageWith(null));
  const seen: ReadonlySet<string>[] = [];
  const unsubscribe = stored.subscribe(() => {
    seen.push(stored.current());
  });

  const before = stored.current();
  expect(stored.current()).toBe(before);

  stored.toggle("a");
  // React skips the update if the object stays the same.
  expect(stored.current()).not.toBe(before);
  expect(stored.current()).toBe(stored.current());

  stored.add(["a", "b", "c"]);
  const complete = stored.current();
  stored.add(["c", "a"]);
  expect(stored.current()).toBe(complete);

  unsubscribe();
  stored.toggle("b");
  expect(seen).toEqual([new Set(["a"]), new Set(["a", "b", "c"])]);
});

test.each(["{", "{}"])(
  "starts without stored when the stored content is unreadable: %s",
  (content) => {
    expect(createStoredIds(storageWith(content)).current()).toEqual(new Set());
  },
);

test("works without a usable storage", () => {
  const stored = createStoredIds({
    read: () => {
      throw new Error("broken disk");
    },
    write: () => {
      throw new Error("full disk");
    },
  });
  const seen: ReadonlySet<string>[] = [];
  stored.subscribe(() => {
    seen.push(stored.current());
  });

  stored.toggle("a");

  expect(stored.current()).toEqual(new Set(["a"]));
  expect(seen).toEqual([new Set(["a"])]);
});

test("takes over what another browser tab stored", () => {
  let storedElsewhere = () => {};
  const storage: IdStorage = {
    ...storageWith(null),
    subscribe: (listener) => {
      storedElsewhere = listener;
    },
  };
  const stored = createStoredIds(storage);
  const seen: ReadonlySet<string>[] = [];
  stored.subscribe(() => {
    seen.push(stored.current());
  });

  storage.write('["a"]');
  storedElsewhere();
  stored.toggle("b");

  expect(seen).toEqual([new Set(["a"]), new Set(["a", "b"])]);
  expect(createStoredIds(storage).current()).toEqual(new Set(["a", "b"]));
});
