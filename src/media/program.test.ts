import { expect, test } from "vitest";
import { sampleSession } from "@/schedule/sample";
import { phaseOf } from "./program";

const minute = 60_000;

function sessionAt(id: string, start: number, end: number, roomId = "hall") {
  return sampleSession({
    id,
    start: start * minute,
    end: end * minute,
    roomId,
  });
}

const talk = sessionAt("talk", 60, 120);
const later = sessionAt("later", 200, 260);

test.each([
  ["15 minutes over without a session soon after", [], 135],
  [
    "until the next session in the room",
    [sessionAt("next", 125, 180), sessionAt("after next", 130, 190)],
    125,
  ],
  [
    "until the planned end despite an overlap",
    [sessionAt("overlap", 90, 180)],
    120,
  ],
  [
    "15 minutes over despite a session elsewhere",
    [sessionAt("elsewhere", 125, 180, "other")],
    135,
  ],
])("is live %s", (_, others, liveUntil) => {
  const sessions = [later, ...[...others].reverse(), talk];
  const phaseAt = (time: number) => phaseOf(talk, sessions, time);

  expect(phaseAt(talk.start - 1)).toBe(null);
  expect(phaseAt(talk.start)).toBe("live");
  expect(phaseAt(liveUntil * minute - 1)).toBe("live");
  expect(phaseAt(liveUntil * minute)).toBe("ended");
});
