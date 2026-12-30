import { expect, test } from "vitest";
import type { Storage, Stored } from "./download";
import {
  createRequestLimiter,
  MAX_WAIT_MS,
  MIN_WAIT_MS,
  type RequestLimiter,
} from "./request-limiter";

const HOUR = 60 * 60_000;

function storageWith(body: string | null): Storage {
  let stored: Stored | null = body === null ? null : { etag: null, body };
  return {
    read: async () => stored,
    write: async (update) => {
      stored = update;
    },
  };
}

function setUp(storage = storageWith(null)) {
  const clock = { now: Date.UTC(2026, 11, 27) };
  const start = () => createRequestLimiter(storage, () => clock.now);
  return { clock, start, limiter: start() };
}

const succeed = async () => {};
const fail = async () => {
  throw new Error("offline");
};

/** Tells both whether the request was sent and what `run` resolved to. */
async function send(
  limiter: RequestLimiter,
  request: () => Promise<unknown>,
  {
    name = "news",
    maxAge = 0,
    version = "1",
    isMissing = false,
    force = false,
  } = {},
) {
  let sent = false;
  const error = await limiter.run(
    name,
    { maxAge, version, isMissing },
    () => {
      sent = true;
      return request();
    },
    force,
  );
  if (sent) return error === null ? "answered" : "failed";
  return error === null ? "fresh" : "waiting";
}

test("sends again only when the answer is too old or for another version", async () => {
  const { clock, limiter } = setUp();
  expect(await send(limiter, succeed, { maxAge: HOUR })).toBe("answered");

  clock.now += HOUR - 1;
  expect(await send(limiter, succeed, { maxAge: HOUR })).toBe("fresh");
  clock.now += 1;
  expect(await send(limiter, succeed, { maxAge: HOUR })).toBe("answered");
  expect(await send(limiter, succeed, { maxAge: 0 })).toBe("answered");

  clock.now += 10_000 * HOUR;
  const forever = { maxAge: Number.POSITIVE_INFINITY };
  expect(await send(limiter, succeed, forever)).toBe("fresh");
  expect(await send(limiter, succeed, { ...forever, version: "2" })).toBe(
    "answered",
  );
  const missing = { ...forever, version: "2", isMissing: true };
  expect(await send(limiter, succeed, missing)).toBe("answered");
});

test("doubles the wait with each failure until a request succeeds", async () => {
  const { clock, limiter } = setUp();
  // Longer than the first waits, which only start once the request has failed.
  const timeOut = async () => {
    clock.now += 3 * 60_000;
    throw new Error("timeout");
  };
  // Enough failures to overflow a wait that is doubled by shifting bits.
  const rarely = { maxAge: Number.POSITIVE_INFINITY, isMissing: true };
  for (let failures = 1; failures <= 40; failures++) {
    expect(await send(limiter, timeOut, rarely)).toBe("failed");
    clock.now += Math.min(MIN_WAIT_MS * 2 ** (failures - 1), MAX_WAIT_MS) - 1;
    expect(await send(limiter, succeed, rarely)).toBe("waiting");
    clock.now += 1;
  }
  // An outage never leaves the app with older content than usual for longer.
  clock.now -= MAX_WAIT_MS / 2;
  expect(await send(limiter, succeed, rarely)).toBe("waiting");
  expect(await send(limiter, succeed, { maxAge: MAX_WAIT_MS / 2 })).toBe(
    "answered",
  );
  expect(await send(limiter, fail)).toBe("failed");
  clock.now += MIN_WAIT_MS;
  expect(await send(limiter, succeed)).toBe("answered");
});

test("waits after a failure despite a fresh answer or a new version", async () => {
  const { limiter } = setUp();
  await send(limiter, succeed);
  expect(await send(limiter, fail, { maxAge: HOUR, force: true })).toBe(
    "failed",
  );

  expect(await send(limiter, succeed, { maxAge: HOUR })).toBe("waiting");
  expect(await send(limiter, succeed, { version: "2" })).toBe("waiting");
});

test("counts the outcome of forced requests", async () => {
  const { clock, limiter } = setUp();
  await send(limiter, fail);
  expect(await send(limiter, fail, { force: true })).toBe("failed");
  clock.now += MIN_WAIT_MS;
  expect(await send(limiter, succeed, { maxAge: HOUR })).toBe("waiting");

  expect(await send(limiter, succeed, { force: true })).toBe("answered");
  expect(await send(limiter, succeed, { maxAge: HOUR })).toBe("fresh");
});

test("remembers names requested at the same time after a restart", async () => {
  const storage = storageWith(null);
  let writes = 0;
  const { clock, start, limiter } = setUp({
    read: storage.read,
    // The first write finishes last, so that it could undo a later one.
    write: async (update) => {
      const delay = writes++ === 0 ? 20 : 0;
      await new Promise((resolve) => setTimeout(resolve, delay));
      await storage.write(update);
    },
  });
  await Promise.all([
    send(limiter, succeed, { name: "map" }),
    send(limiter, fail, { name: "news" }),
    limiter.run("schedule", { maxAge: HOUR }, succeed),
  ]);

  const restarted = start();
  expect(await send(restarted, fail, { name: "map", maxAge: HOUR })).toBe(
    "fresh",
  );
  expect(await restarted.run("schedule", { maxAge: HOUR }, fail)).toBeNull();
  expect(await restarted.run("news", { maxAge: HOUR }, succeed)).toBe(
    "offline",
  );

  clock.now += MIN_WAIT_MS;
  expect(await send(restarted, fail, { name: "news" })).toBe("failed");
  clock.now += MIN_WAIT_MS;
  expect(await send(start(), succeed, { name: "news", maxAge: HOUR })).toBe(
    "waiting",
  );
});

const brokenStorage: Storage = {
  read: async () => {
    throw new Error("broken disk");
  },
  write: async () => {
    throw new Error("full disk");
  },
};

test.each([
  ["fails", brokenStorage],
  ["holds no JSON", storageWith("{")],
  ["holds unexpected JSON", storageWith("null")],
])("still limits requests when the storage %s", async (_, storage) => {
  const { limiter } = setUp(storage);

  expect(await send(limiter, succeed, { maxAge: HOUR })).toBe("answered");
  expect(await send(limiter, succeed, { maxAge: HOUR })).toBe("fresh");
});

test.each([
  ["an answer", succeed],
  ["a failure", fail],
])(
  "ignores %s from the future after the clock was set back",
  async (_, request) => {
    const { clock, limiter } = setUp();
    await send(limiter, request);

    clock.now -= 24 * HOUR;
    expect(await send(limiter, succeed, { maxAge: HOUR })).toBe("answered");
  },
);
