import { expect, test } from "vitest";
import { parseProfiles } from "./profiles";

function documentOf(days: unknown) {
  return { schedule: { conference: { days } } };
}

function event(...persons: unknown[]) {
  return { guid: "event", title: "Opening", persons };
}

function person(guid: string | undefined, avatar: unknown, biography: unknown) {
  return { guid, name: "Ada", public_name: "Ada", avatar, biography, url };
}

const avatar = "https://example.org/ada.png";
const url = "https://example.org/ada";

test("reads the profiles of all days and rooms without the broken parts", () => {
  const profiles = parseProfiles(
    documentOf([
      {
        rooms: {
          access: [
            null,
            { guid: "no-persons", title: "Broken" },
            event(
              null,
              person(undefined, avatar, "No guid"),
              person("both", avatar, "Counts"),
              person("neither", null, null),
              person("empty", "", ""),
            ),
          ],
          hall: [event(person("avatar", avatar, ""))],
        },
      },
      {
        rooms: {
          access: [
            event(
              person("biography", null, "Computes"),
              person("insecure", "http://example.org/ada.png", "Computes"),
            ),
          ],
        },
      },
    ]),
  );

  expect(profiles).toEqual(
    new Map([
      ["both", { avatar, biography: "Counts", url }],
      ["avatar", { avatar, biography: null, url }],
      ["biography", { avatar: null, biography: "Computes", url }],
      ["insecure", { avatar: null, biography: "Computes", url }],
    ]),
  );
});

test.each([
  ["no document", null],
  ["no days", documentOf(undefined)],
])("rejects %s", (_, document) => {
  expect(() => parseProfiles(document)).toThrow();
});
