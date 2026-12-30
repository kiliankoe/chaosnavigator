import * as fc from "fast-check";
import { expect, test } from "vitest";
import { type News, parseNews } from "./news";

/** Escapes like PHP's htmlspecialchars. */
const escapeXml = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

const berlinTime = (ms: number) =>
  new Date(ms + 3_600_000).toISOString().replace(".000Z", "+01:00");

function entryOf(news: News) {
  const author = `<author>
                <name>${escapeXml(news.author ?? "")}</name>
            </author>`;
  return `
    <entry>
            <title>${escapeXml(news.title)}</title>
            <id>${news.id}</id>
            <link href="${news.url}"/>
            <updated>${berlinTime(news.updated)}</updated>
            <published>${berlinTime(news.published)}</published>
            ${news.author === null ? "" : author}
            <content type="html">
                ${escapeXml(news.text)}
            </content>
    </entry>`;
}

const feedOf = (...entries: string[]) => `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
    <id>https://engel.example.org/</id>
    <title>Engelsystem</title>
    <updated>2026-12-29T14:43:29+01:00</updated>
    <link rel="self" type="application/atom+xml" href="https://engel.example.org/atom?key="/>${entries.join("")}
</feed>
`;

const userInput = fc.oneof(
  fc
    .string({
      unit: fc.constantFrom(
        ..."&<>\"'#;*01e. \nä🦊",
        "&lt;",
        "&amp;",
        "&#039;",
        "<br>",
        "]]>",
      ),
    })
    .map((text) => text.trim())
    .filter((text) => text !== ""),
  fc.constantFrom("1312", "007", "1e3", "true"),
  // Parsers may limit how many entities they decode.
  fc.constant('"'.repeat(5000)),
);

const time = fc
  .integer({ min: Date.UTC(2026, 11, 1) / 1000, max: Date.UTC(2027, 0) / 1000 })
  .map((seconds) => seconds * 1000);

const newsItem: fc.Arbitrary<News> = fc
  .record({
    number: fc.nat(),
    title: userInput,
    text: userInput,
    author: fc.option(userInput),
    published: time,
    updated: time,
  })
  .map(({ number, ...news }) => ({
    ...news,
    id: `urn:uuid:${number}`,
    url: `https://engel.example.org/news/${number}`,
  }));

test("reads any news as they were written, most recently updated first", async () => {
  await fc.assert(
    fc.property(
      fc.uniqueArray(newsItem, { selector: ({ updated }) => updated }),
      (news) => {
        expect(parseNews(feedOf(...news.map(entryOf)))).toEqual(
          [...news].sort((a, b) => b.updated - a.updated),
        );
      },
    ),
  );
});

const kitchen: News = {
  id: "urn:uuid:1",
  title: "Kitchen",
  text: "Soup is ready.",
  author: "nina",
  published: Date.UTC(2026, 11, 29, 12),
  updated: Date.UTC(2026, 11, 29, 13),
  url: "https://engel.example.org/news/1",
};

test("leaves out the marker that ends the preview on the website", () => {
  const entry = entryOf({ ...kitchen, text: "Soup.\n\n[more]\n\nAnd bread." });
  const text = parseNews(feedOf(entry))[0]?.text;
  expect(text?.split(/\s+/)).toEqual(["Soup.", "And", "bread."]);
});

test("skips a broken entry, but tells an unreadable feed from an empty one", () => {
  const entry = entryOf(kitchen);
  const broken = entry.replace(
    /<updated>.*<\/updated>/,
    "<updated>soon</updated>",
  );

  expect(parseNews(feedOf(broken, entry))).toEqual([kitchen]);
  expect(() => parseNews(feedOf(broken))).toThrow();
  // Cut off within the second entry.
  expect(() => parseNews(feedOf(entry, entry).slice(0, -60))).toThrow();
  expect(() => parseNews("maintenance")).toThrow();
  expect(() => parseNews("<html><body>Login</body></html>")).toThrow();
});
