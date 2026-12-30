import { expect, test } from "vitest";
import { findPerson } from "./people";
import { sampleSchedule, sampleSession } from "./sample";

test("finds a person by id with all their sessions by start", () => {
  const ada = { id: "p1", name: "Ada" };
  const grace = { id: "p2", name: "Grace" };
  const namesake = { id: "p3", name: "Ada" };
  const late = sampleSession({ id: "late", start: 2, people: [grace, ada] });
  const early = sampleSession({ id: "early", start: 1, people: [ada] });
  const other = sampleSession({ id: "other", people: [namesake] });
  const schedule = sampleSchedule({ sessions: [late, other, early] });

  expect(findPerson(schedule, "p1")).toEqual({
    person: ada,
    sessions: [early, late],
  });
  expect(findPerson(schedule, "unknown")).toBeNull();
});
