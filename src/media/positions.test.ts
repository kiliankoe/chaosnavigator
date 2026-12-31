import { expect, test } from "vitest";
import type { IdStorage } from "@/stored-ids/stored-ids";
import { createPositions } from "./positions";

function storageWith(content: string | null): IdStorage {
  let stored = content;
  return {
    read: () => stored,
    write: (next) => {
      stored = next;
    },
  };
}

test.each([
  ["after the first seconds", 11, 100, 11],
  ["at the start of a video seen for a moment", 9, 100, 0],
  ["just before the end", 69, 100, 69],
  ["at the start of a video seen to the end", 71, 100, 0],
  ["in a video of duration 0", 40, 0, 40],
  ["in a video of unknown duration", 40, Number.NaN, 40],
])("continues %s, also after a restart", (_, position, duration, expected) => {
  const storage = storageWith(null);
  const positions = createPositions(storage);
  positions.remember("other", 20, 100);
  positions.remember("talk", 50, 100);

  positions.remember("talk", position, duration);

  for (const current of [positions, createPositions(storage)]) {
    expect(current.get("talk")).toBe(expected);
    expect(current.get("other")).toBe(20);
  }
});

test.each(["{", "null", "[]"])(
  "starts over when the stored content is unreadable: %s",
  (content) => {
    const storage = storageWith(content);
    const positions = createPositions(storage);
    expect(positions.get("talk")).toBe(0);

    positions.remember("talk", 50, 100);
    expect(createPositions(storage).get("talk")).toBe(50);
  },
);

test("works without a usable storage", () => {
  const positions = createPositions({
    read: () => {
      throw new Error("broken disk");
    },
    write: () => {
      throw new Error("full disk");
    },
  });

  positions.remember("talk", 50, 100);

  expect(positions.get("talk")).toBe(50);
});
