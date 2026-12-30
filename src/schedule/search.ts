import { roomColumns } from "@/calendar/layout";
import { type FoundPerson, peopleOf } from "./people";
import type { Room, Schedule, Session } from "./schedule";

export type SearchResults = {
  rooms: Room[];
  people: FoundPerson[];
  sessions: Session[];
};

function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/**
 * Prepares a search for names that contain every word of the query. Names that
 * begin with the query come first. A blank query finds everything.
 */
export function searchNames<T>(
  items: T[],
  nameOf: (item: T) => string,
): (query: string) => T[] {
  const entries = items.map((item) => ({
    item,
    name: normalize(nameOf(item)),
  }));

  return (query) => {
    const text = normalize(query).trim();
    const words = text.split(/\s+/);
    const found = entries.filter(({ name }) =>
      words.every((word) => name.includes(word)),
    );
    const isStart = ({ name }: { name: string }) => name.startsWith(text);
    return [
      ...found.filter(isStart),
      ...found.filter((entry) => !isStart(entry)),
    ].map(({ item }) => item);
  };
}

/**
 * Prepares a search over all sessions, including those without a room, and over
 * the names of people and of rooms that have sessions.
 *
 * A session matches when every word of the query occurs somewhere in its
 * title, subtitle, people, place, track, abstract or description. Case and
 * diacritics do not matter. Sessions with all words in the title come first,
 * and within both groups the order is by start. A blank query finds nothing.
 */
export function createSearch(
  schedule: Schedule,
): (query: string) => SearchResults {
  const searchRooms = searchNames(
    roomColumns(schedule).map(({ room }) => room),
    ({ name }) => name,
  );
  const searchPeople = searchNames(
    [...peopleOf(schedule).values()].sort((a, b) =>
      a.person.name.localeCompare(b.person.name),
    ),
    ({ person }) => person.name,
  );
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
    if (words.length === 0) return { rooms: [], people: [], sessions: [] };

    const inTitle: Session[] = [];
    const elsewhere: Session[] = [];
    for (const { session, title, text } of entries) {
      if (words.every((word) => title.includes(word))) inTitle.push(session);
      else if (words.every((word) => text.includes(word)))
        elsewhere.push(session);
    }
    return {
      rooms: searchRooms(query),
      people: searchPeople(query),
      sessions: [...inTitle, ...elsewhere],
    };
  };
}
