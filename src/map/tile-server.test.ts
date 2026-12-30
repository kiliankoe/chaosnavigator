import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  createTileServer,
  MAX_WAIT_MS,
  MIN_WAIT_MS,
  REPORT_LIMIT_MS,
  type WaitingTile,
} from "./tile-server";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

/** The default for `random` leaves the waits at their exact length. */
function setUp<Name extends string>(names: Name[], random = 0.5) {
  const server = createTileServer(() => random);
  let loaded: Name[] = [];
  const tiles = Object.fromEntries(
    names.map((name) => [name, server.createTile(() => loaded.push(name))]),
  ) as Record<Name, WaitingTile>;
  return {
    server,
    tiles,
    /** Lets time pass and returns the tiles loaded since the last call. */
    after(ms: number) {
      vi.advanceTimersByTime(ms);
      const names = loaded.sort();
      loaded = [];
      return names;
    },
  };
}

test("loads a broken tile ever more rarely without delaying others", () => {
  const { server, tiles, after } = setUp(["broken", "healthy"], 0.25);
  for (const seconds of [5, 10, 20, 40, 60, 60]) {
    tiles.broken.failed();
    expect(server.isDown()).toBe(false);
    tiles.healthy.wait();
    expect(after(0)).toEqual(["healthy"]);
    tiles.healthy.succeeded();
    expect(after(seconds * 750 - 1)).toEqual([]);
    expect(after(1)).toEqual(["broken"]);
  }

  tiles.broken.succeeded();
  tiles.broken.failed();
  expect(after(MIN_WAIT_MS * 0.75)).toEqual(["broken"]);

  tiles.broken.failed();
  tiles.broken.stop();
  expect(after(2 * MAX_WAIT_MS)).toEqual([]);
});

test("asks one tile per round while down, those with few failures first", () => {
  const { tiles, after } = setUp(["broken", "failed", "fresh"], 0.25);
  tiles.broken.failed();
  after(MIN_WAIT_MS);
  tiles.broken.failed();
  after(2 * MIN_WAIT_MS);
  tiles.broken.failed();
  after(1000);
  tiles.failed.failed();
  tiles.fresh.wait();

  const asked = [5, 10, 20, 40, 60, 60].map((seconds) => {
    expect(after(seconds * 750 - 1)).toEqual([]);
    const names = after(1);
    expect(names).toHaveLength(1);
    const [name = "broken"] = names;
    tiles[name].failed();
    return name;
  });
  expect(asked[0]).toBe("fresh");
  // Both have failed once by now, so either may come first.
  expect(asked.slice(1, 3).sort()).toEqual(["failed", "fresh"]);
});

test("starts the next round only when the asking tile fails or is silent", () => {
  const { tiles, after } = setUp(["a", "b", "late", "later", "fresh"]);
  tiles.a.failed();
  tiles.b.failed();
  tiles.fresh.wait();
  after(1000);
  tiles.late.failed();
  expect(after(MIN_WAIT_MS - 1001)).toEqual([]);
  expect(after(1)).toEqual(["fresh"]);
  tiles.later.failed();
  tiles.fresh.failed();

  expect(after(2 * MIN_WAIT_MS - 1)).toEqual([]);
  const [silent = "a"] = after(1);
  expect(after(REPORT_LIMIT_MS)).toEqual([]);
  expect(after(4 * MIN_WAIT_MS - 1)).toEqual([]);
  const [asking = "a"] = after(1);
  expect(asking).not.toBe(silent);

  // Slow answers still count, while the last request is on its way.
  tiles[silent].succeeded();
  const recovered = after(0);
  expect([asking, silent, ...recovered].sort()).toEqual(
    Object.keys(tiles).sort(),
  );
  for (const name of recovered) tiles[name].failed();
  expect(after(MIN_WAIT_MS)).toHaveLength(1);
});

test("replaces the asking tile only if it leaves before it reported", () => {
  const { tiles, after } = setUp(["a", "b", "c", "fresh"]);
  tiles.a.failed();
  tiles.b.failed();
  tiles.c.failed();
  tiles.fresh.wait();
  expect(after(MIN_WAIT_MS)).toEqual(["fresh"]);
  tiles.c.stop();
  expect(after(0)).toEqual([]);
  tiles.fresh.failed();
  tiles.fresh.stop();
  expect(after(2 * MIN_WAIT_MS - 1)).toEqual([]);

  const [first = "fresh", ...others] = after(1);
  expect(others).toEqual([]);
  tiles[first].stop();
  expect([first, ...after(0)].sort()).toEqual(["a", "b"]);
});

test("asks the next tile at once if nobody was waiting", () => {
  const { tiles, after } = setUp(["a", "b", "c", "d"]);
  tiles.a.failed();
  tiles.b.failed();
  tiles.a.stop();
  tiles.b.stop();
  after(MIN_WAIT_MS);
  tiles.c.wait();
  tiles.d.wait();
  expect(after(0)).toEqual(["c"]);
});

test("recovers with a success, except for tiles that just failed", () => {
  const { server, tiles, after } = setUp(["a", "b", "c", "fresh", "late"]);
  tiles.a.failed();
  tiles.b.failed();
  expect(server.isDown()).toBe(true);
  tiles.c.wait();
  expect(after(MIN_WAIT_MS)).toEqual(["c"]);
  tiles.c.failed();
  tiles.fresh.wait();
  expect(after(1000)).toEqual([]);
  tiles.late.succeeded();
  expect(server.isDown()).toBe(false);
  expect(after(0)).toEqual(["a", "b", "fresh"]);
  expect(after(MIN_WAIT_MS - 1001)).toEqual([]);
  expect(after(1)).toEqual(["c"]);

  // Later than the start of c's wait, so that a leftover shared wait shows.
  after(1000);
  tiles.a.failed();
  expect(server.isDown()).toBe(false);
  tiles.b.failed();
  expect(server.isDown()).toBe(true);
  expect(after(MIN_WAIT_MS - 1)).toEqual([]);
  const [asking = "c"] = after(1);
  tiles[asking].succeeded();
  // The other one has failed twice in a row.
  expect(after(MIN_WAIT_MS - 1)).toEqual([]);
  expect(after(MAX_WAIT_MS)).toEqual([asking === "a" ? "b" : "a"]);
});

test("loads nothing while paused and catches up afterwards", () => {
  const { server, tiles, after } = setUp(["a", "b", "c", "d", "e"]);
  const expectOnlyOnResuming = (ms: number, names: string[]) => {
    expect(after(ms)).toEqual([]);
    server.setPaused(false);
    expect(after(0)).toEqual(names);
    server.setPaused(true);
  };
  server.setPaused(true);
  tiles.a.failed();
  tiles.c.wait();
  expectOnlyOnResuming(MIN_WAIT_MS, ["a", "c"]);

  tiles.a.failed();
  tiles.b.failed();
  expect(server.isDown()).toBe(true);
  expectOnlyOnResuming(1000, []);
  expectOnlyOnResuming(MIN_WAIT_MS, ["b"]);
  tiles.d.wait();
  tiles.b.stop();
  expectOnlyOnResuming(0, ["d"]);
  tiles.e.wait();
  tiles.d.succeeded();
  expect(server.isDown()).toBe(false);
  expectOnlyOnResuming(MIN_WAIT_MS, ["a", "e"]);
});
