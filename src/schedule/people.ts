import type { Person, Schedule, Session } from "./schedule";

/** The sessions are ordered by start. */
export type FoundPerson = { person: Person; sessions: Session[] };

/**
 * Everyone who takes part in a session, by ID. Several people may share a name,
 * only the ID tells them apart.
 */
export function peopleOf(schedule: Schedule): Map<string, FoundPerson> {
  const people = new Map<string, FoundPerson>();
  for (const session of [...schedule.sessions].sort(
    (a, b) => a.start - b.start,
  )) {
    for (const person of session.people) {
      const found = people.get(person.id);
      if (found) found.sessions.push(session);
      else people.set(person.id, { person, sessions: [session] });
    }
  }
  return people;
}

/** Null for an unknown ID. */
export function findPerson(schedule: Schedule, id: string): FoundPerson | null {
  return peopleOf(schedule).get(id) ?? null;
}
