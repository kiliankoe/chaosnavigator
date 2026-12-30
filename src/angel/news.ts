import { XMLParser } from "fast-xml-parser";
import { z } from "zod";
import { listOf } from "@/schedule/lists";
import { time } from "./time";

export type News = {
  id: string;
  title: string;
  /** Markdown, although the feed calls it HTML. */
  text: string;
  author: string | null;
  /** Milliseconds since the epoch. */
  published: number;
  updated: number;
  url: string;
};

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "",
  // Titles such as "007" are no numbers.
  parseTagValue: false,
  // Decodes numbered characters as well, such as the apostrophe.
  htmlEntities: true,
  // A single entry would not be a list otherwise.
  isArray: (name) => name === "entry",
});

// Ends the preview on the website, which does not show it either. Before a
// parenthesis, it is the text of a link.
const PREVIEW_END = /\[\s*more\s*\](?!\()/gi;

const feedSchema = z.object({
  // Without entries, the feed only holds texts.
  feed: z.object({ entry: z.array(z.unknown()).default([]) }),
});

const newsSchema = z
  .object({
    id: z.string().min(1),
    title: z.string(),
    content: z.object({ "#text": z.string().default("") }),
    author: z.object({ name: z.string() }).nullish().catch(null),
    published: time,
    updated: time,
    link: z.object({ href: z.string() }),
  })
  .transform(
    ({ id, title, content, author, published, updated, link }): News => ({
      id,
      title,
      text: content["#text"].replace(PREVIEW_END, "").trim(),
      author: author?.name || null,
      published,
      updated,
      url: link.href,
    }),
  );

/** Reads the Atom feed, most recently updated first. Leaves out broken entries. */
export function parseNews(body: string): News[] {
  const { entry: entries } = feedSchema.parse(
    // Rejects a feed that was cut off.
    parser.parse(body, true),
  ).feed;
  const news = listOf(newsSchema).parse(entries);
  if (news.length === 0 && entries.length > 0) {
    throw new Error("The feed has news, but none is readable");
  }
  return news.sort((a, b) => b.updated - a.updated);
}
