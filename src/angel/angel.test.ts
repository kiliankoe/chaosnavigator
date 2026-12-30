import { expect, test, vi } from "vitest";
import type { Stored } from "@/schedule/download";
import { type AngelState, createAngel } from "./angel";

const url = "https://engel.example.org/shifts-json-export";
const key = "fake-key";

/** What stays on the device when the app restarts. */
function emptyDevice() {
  const device = {
    key: null as string | null,
    stored: null as Stored | null,
    keys: {
      read: async () => device.key,
      write: async (next: string) => {
        device.key = next;
      },
      remove: async () => {
        device.key = null;
      },
    },
    storage: {
      read: async () => device.stored,
      write: async (next: Stored) => {
        device.stored = next;
      },
      remove: async () => {
        device.stored = null;
      },
    },
  };
  return device;
}

function exportOf(title: string) {
  return JSON.stringify([
    {
      title,
      description: "",
      link: "https://engel.example.org/shifts/1",
      Comment: "",
      SID: 1,
      shifttype_name: "Build-Up",
      shifttype_description: "",
      Name: "Hall 1",
      map_url: "",
      start_date: "2026-12-26T10:30:00+01:00",
      end_date: "2026-12-26T12:00:00+01:00",
    },
  ]);
}

/** Knows a single key and only accepts it as a header at the exact address. */
function engelsystem() {
  const server = {
    title: "first",
    requests: 0,
    /** Replaces the regular answer. */
    override: null as (() => Promise<Response>) | null,
  };
  const respond: typeof fetch = async (input, init) => {
    server.requests += 1;
    if (server.override) return server.override();
    const request = new Request(input, init);
    const { url: address, headers } = request;
    if (address !== url) return new Response(null, { status: 404 });
    // The key must not reach other hosts, nor stay on the device, nor a session.
    expect(headers.get("Cache-Control")).toBe("no-store");
    expect(request).toMatchObject({ redirect: "error", credentials: "omit" });
    if (headers.get("x-api-key") !== key) {
      return new Response("[]", { status: 403 });
    }
    const etag = `"${server.title}"`;
    return headers.get("If-None-Match") === etag
      ? new Response(null, { status: 304 })
      : new Response(exportOf(server.title), { headers: { ETag: etag } });
  };
  return { server, respond };
}

function setUp() {
  const device = emptyDevice();
  const { server, respond } = engelsystem();
  const start = () =>
    createAngel({
      url,
      keys: device.keys,
      storage: device.storage,
      fetch: respond,
    });
  return { device, server, start };
}

async function connected() {
  const context = setUp();
  const angel = context.start();
  await angel.load();
  expect(await angel.connect(key)).toBeNull();
  return { ...context, angel };
}

const titles = ({ shifts }: AngelState) => shifts?.map(({ title }) => title);

const disconnectedState = { connected: false, shifts: null, problem: null };

test("connects and has the shifts offline after a restart", async () => {
  const { server, start } = setUp();
  const angel = start();
  expect(angel.current()).toEqual({ ...disconnectedState, connected: null });

  await angel.load();
  await angel.refresh();
  expect(angel.current()).toEqual(disconnectedState);
  expect(server.requests).toBe(0);

  expect(await angel.connect(key)).toBeNull();
  expect(angel.current()).toMatchObject({ connected: true, problem: null });
  expect(titles(angel.current())).toEqual(["first"]);

  const requests = server.requests;
  const restarted = start();
  await restarted.load();
  expect(restarted.current()).toEqual(angel.current());
  expect(server.requests).toBe(requests);
});

const offline = async () => {
  throw new TypeError("offline");
};

// Usable bodies, so that only the status tells the failure.
const failures = [
  [
    "rejected",
    "the key is not valid",
    async () => new Response(exportOf("no"), { status: 403 }),
  ],
  [
    "failed",
    "the server reports an error",
    async () => new Response(exportOf("no"), { status: 500 }),
  ],
  ["failed", "the network is down", offline],
] as const;

test.each(failures)(
  "keeps nothing when connecting is %s because %s",
  async (problem, _, answer) => {
    const { device, server, start } = setUp();
    const angel = start();
    await angel.load();

    server.override = answer;
    expect(await angel.connect(key)).toBe(problem);

    expect(angel.current()).toEqual(disconnectedState);
    expect(device).toMatchObject({ key: null, stored: null });
  },
);

test.each(failures)(
  "keeps the shifts when a refresh is %s because %s, until one succeeds",
  async (problem, _, answer) => {
    const { angel, server } = await connected();
    const { shifts } = angel.current();

    server.override = answer;
    await angel.refresh();
    expect(angel.current()).toEqual({ connected: true, shifts, problem });

    // The server answers that nothing changed, which is a success, too.
    server.override = null;
    await angel.refresh();
    expect(angel.current()).toEqual({ connected: true, shifts, problem: null });

    server.title = "second";
    await angel.refresh();
    expect(titles(angel.current())).toEqual(["second"]);
  },
);

/** Holds back answers until the returned functions are called. */
function heldBack(server: ReturnType<typeof engelsystem>["server"]) {
  const answers: ((response: Response) => void)[] = [];
  server.override = () => new Promise((respond) => answers.push(respond));
  return answers;
}

test("forgets everything on disconnect, even during a running refresh", async () => {
  const { angel, device, server } = await connected();
  const answers = heldBack(server);

  const running = angel.refresh();
  await vi.waitFor(() => expect(answers).toHaveLength(1));
  await angel.disconnect();
  answers[0]?.(new Response(exportOf("late")));
  await running;

  expect(angel.current()).toEqual(disconnectedState);
  expect(device).toMatchObject({ key: null, stored: null });
});

test("removes the shifts even if the key cannot be removed", async () => {
  const { angel, device } = await connected();
  device.keys.remove = async () => {
    throw new Error("keychain");
  };

  await expect(angel.disconnect()).rejects.toThrow("keychain");
  expect(device.stored).toBeNull();
});

test("tries again when a refresh fails that was requested twice", async () => {
  const { angel, server } = await connected();
  const answers = heldBack(server);

  const first = angel.refresh();
  await vi.waitFor(() => expect(answers).toHaveLength(1));
  const second = angel.refresh();
  server.override = null;
  server.title = "second";
  answers[0]?.(new Response(null, { status: 500 }));
  await Promise.all([first, second]);

  expect(angel.current().problem).toBeNull();
  expect(titles(angel.current())).toEqual(["second"]);
});

test("refreshes a new connection while a request of the old one hangs", async () => {
  const { angel, server } = await connected();
  const answers = heldBack(server);
  angel.refresh();
  await vi.waitFor(() => expect(answers).toHaveLength(1));

  await angel.disconnect();
  server.override = null;
  await angel.connect(key);
  server.title = "second";
  await angel.refresh();
  expect(titles(angel.current())).toEqual(["second"]);
});

test("gives subscribers a new state for a change", async () => {
  const { angel, server } = await connected();
  const seen: AngelState[] = [];
  const unsubscribe = angel.subscribe(() => {
    seen.push(angel.current());
  });
  const before = angel.current();
  expect(angel.current()).toBe(before);

  server.title = "second";
  await angel.refresh();
  // React skips the update if the object stays the same.
  expect(angel.current()).not.toBe(before);
  expect(seen.at(-1)).toBe(angel.current());

  unsubscribe();
  const count = seen.length;
  await angel.disconnect();
  expect(seen).toHaveLength(count);
});
