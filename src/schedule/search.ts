import type { Schedule, Session } from "./schedule";

function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/**
 * Prepares a search over all sessions, including those without a room.
 *
 * A session matches when every word of the query occurs somewhere in its
 * title, subtitle, people, place, track, abstract or description. Case and
 * diacritics do not matter. Sessions with all words in the title come first,
 * and within both groups the order is by start. A blank query finds nothing.
 */
export function createSearch(schedule: Schedule): (query: string) => Session[] {
  const entries = [...schedule.sessions]
    .sort((a, b) => a.start - b.start)
    .map((session) => ({
      session,
      title: normalize(session.title),
      text: normalize(
        [
          session.title,
          session.subtitle,
          ...session.people.map(({ name }) => name),
          session.place,
          session.track?.name,
          session.abstract,
          ...Object.values(session.description),
        ].join("\n"),
      ),
    }));

  return (query) => {
    const words = normalize(query).split(/\s+/).filter(Boolean);
    if (words.length === 0) return [];

    const inTitle: Session[] = [];
    const elsewhere: Session[] = [];
    for (const { session, title, text } of entries) {
      if (words.every((word) => title.includes(word))) inTitle.push(session);
      else if (words.every((word) => text.includes(word)))
        elsewhere.push(session);
    }
    return [...inTitle, ...elsewhere];
  };
}
