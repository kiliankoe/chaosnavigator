import type { AudioTrack } from "expo-video";
import { expect, test } from "vitest";
import type { IdStorage } from "@/stored-ids/stored-ids";
import { createPlayback, languageOf, trackFor } from "./playback";

function storageWith(content: string | null): IdStorage {
  let stored = content;
  return {
    read: () => stored,
    write: (next) => {
      stored = next;
    },
  };
}

test("keeps each choice until it changes, also after a restart", () => {
  const storage = storageWith(null);
  const playback = createPlayback(storage);
  playback.change({ language: "de" });
  playback.change({ speed: 1.5 });
  for (const current of [playback, createPlayback(storage)]) {
    expect(current.current()).toEqual({ speed: 1.5, language: "de" });
  }

  playback.change({ language: null });
  for (const current of [playback, createPlayback(storage)]) {
    expect(current.current()).toEqual({ speed: 1.5, language: null });
  }
});

test.each([null, "{", "null", "[]"])(
  "plays the original at normal speed when the stored content is %s",
  (content) => {
    expect(createPlayback(storageWith(content)).current()).toEqual({
      speed: 1,
      language: null,
    });
  },
);

test("works without a usable storage", () => {
  const playback = createPlayback({
    read: () => {
      throw new Error("broken disk");
    },
    write: () => {
      throw new Error("full disk");
    },
  });

  playback.change({ speed: 1.5 });

  expect(playback.current()).toEqual({ speed: 1.5, language: null });
});

// The original is not first, so that picking the first track fails.
const french: AudioTrack = { language: "fr", label: "French" };
const original: AudioTrack = {
  language: "en",
  label: "English",
  isDefault: true,
};
const german: AudioTrack = { language: "de", label: "German" };
const tracks = [french, original, german];

test.each([
  ["the preferred interpretation", tracks, "de", german],
  ["the original without a preference", tracks, null, original],
  ["the original when the language is missing", tracks, "es", original],
  ["nothing without tracks", [], "de", undefined],
])("plays %s", (_, available, language, expected) => {
  expect(trackFor(available, language)).toBe(expected);
});

test("prefers the language of an interpretation, but none for the original", () => {
  expect(languageOf(german)).toBe("de");
  expect(languageOf(original)).toBeNull();
});
