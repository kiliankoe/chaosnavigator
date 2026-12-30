import { expect, test, vi } from "vitest";
import type { Stored } from "@/schedule/download";
import type { RequestLimiter } from "@/schedule/request-limiter";
import { type AngelState, createAngel } from "./angel";

const urls = {
  shifts: "https://engel.example.org/shifts-json-export",
  news: "https://engel.example.org/atom",
};
type Name = keyof typeof urls;
const key = "fake-key";

const alwaysDue: RequestLimiter = {
  run: (_name, _rule, request) =>
    request().then(
      () => null,
      (error: Error) => error.message,
    ),
};

/** What stays on the device when the app restarts. */
function emptyDevice() {
  const stored: Record<Name, Stored | null> = { shifts: null, news: null };
  const storageOf = (name: Name) => ({
    read: async () => stored[name],
    write: async (next: Stored) => {
      stored[name] = next;
    },
    remove: async () => {
      stored[name] = null;
    },
  });
  const device = {
    key: null as string | null,
    stored,
    keys: {
      read: async () => device.key,
      write: async (next: string) => {
        device.key = next;
      },
      remove: async () => {
        device.key = null;
      },
    },
    storages: { shifts: storageOf("shifts"), news: storageOf("news") },
    limiter: { ...alwaysDue },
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

function feedOf(title: string) {
  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
    <id>https://engel.example.org/</id>
    <title>Engelsystem</title>
    <updated>2026-12-29T14:43:29+01:00</updated>
    <entry>
            <title>${title}</title>
            <id>urn:uuid:1</id>
            <link href="https://engel.example.org/news/1"/>
            <updated>2026-12-29T14:43:29+01:00</updated>
            <published>2026-12-29T13:44:22+01:00</published>
            <author>
                <name>nina</name>
            </author>
            <content type="html">
                Text
            </content>
    </entry>
</feed>`;
}

const bodyOf = { shifts: exportOf, news: feedOf };

type Answer = () => Promise<Response>;

/** Knows a single key and only accepts it as a header at the exact addresses. */
function engelsystem() {
  const server = {
    titles: { shifts: "first", news: "first" },
    requests: 0,
    /** Replace the regular answers. */
    overrides: { shifts: null, news: null } as Record<Name, Answer | null>,
  };
  const respond: typeof fetch = async (input, init) => {
    server.requests += 1;
    const request = new Request(input, init);
    const { url, headers } = request;
    const name = (["shifts", "news"] as const).find((it) => urls[it] === url);
    if (!name) return new Response(null, { status: 404 });
    const override = server.overrides[name];
    if (override) return override();
    // The key must not reach other hosts, nor stay on the device, nor a session.
    expect(headers.get("Cache-Control")).toBe("no-store");
    expect(request).toMatchObject({ redirect: "error", credentials: "omit" });
    if (headers.get("x-api-key") !== key) {
      return new Response("[]", { status: 403 });
    }
    const title = server.titles[name];
    const etag = `"${title}"`;
    return headers.get("If-None-Match") === etag
      ? new Response(null, { status: 304 })
      : new Response(bodyOf[name](title), { headers: { ETag: etag } });
  };
  return { server, respond };
}

function setUp() {
  const device = emptyDevice();
  const { server, respond } = engelsystem();
  const start = () =>
    createAngel({
      urls,
      keys: device.keys,
      storages: device.storages,
      limiter: device.limiter,
      fetch: respond,
    });
  return { device, server, start };
}

async function connected() {
  const context = setUp();
  const angel = context.start();
  await angel.load();
  expect(await angel.connect(key)).toBeNull();
  await newsArrived(angel);
  return { ...context, angel };
}

/** Connecting does not wait for the news. */
const newsArrived = (angel: ReturnType<typeof createAngel>) =>
  vi.waitFor(() => expect(angel.current().news).not.toBeNull());

const titles = ({ shifts, news }: AngelState) => ({
  shifts: shifts?.map(({ title }) => title),
  news: news?.map(({ title }) => title),
});

const disconnectedState = {
  connected: false,
  shifts: null,
  news: null,
  problem: null,
  newsFailed: false,
};
const nothingStored = { key: null, stored: { shifts: null, news: null } };

test("connects and has the shifts and news offline after a restart", async () => {
  const { server, start } = setUp();
  const angel = start();
  expect(angel.current()).toEqual({ ...disconnectedState, connected: null });

  await angel.load();
  await angel.refresh();
  expect(angel.current()).toEqual(disconnectedState);
  expect(server.requests).toBe(0);

  expect(await angel.connect(key)).toBeNull();
  await newsArrived(angel);
  expect(angel.current()).toMatchObject({
    connected: true,
    problem: null,
    newsFailed: false,
  });
  expect(titles(angel.current())).toEqual({
    shifts: ["first"],
    news: ["first"],
  });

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
    async (body: string) => new Response(body, { status: 403 }),
  ],
  [
    "failed",
    "the server reports an error",
    async (body: string) => new Response(body, { status: 500 }),
  ],
  ["failed", "the network is down", offline],
] as const;

test.each(failures)(
  "keeps nothing when connecting is %s because %s",
  async (problem, _, answer) => {
    const { device, server, start } = setUp();
    const angel = start();
    await angel.load();

    server.overrides.shifts = () => answer(exportOf("no"));
    expect(await angel.connect(key)).toBe(problem);

    expect(angel.current()).toEqual(disconnectedState);
    expect(device).toMatchObject(nothingStored);
  },
);

test.each(failures)(
  "keeps the shifts and updates the news when a refresh is %s because %s, until one succeeds",
  async (problem, _, answer) => {
    const { angel, server } = await connected();
    const { shifts } = angel.current();

    server.overrides.shifts = () => answer(exportOf("no"));
    server.titles.news = "second";
    await angel.refresh();
    const { news } = angel.current();
    expect(titles(angel.current()).news).toEqual(["second"]);
    const state = { connected: true, shifts, news, newsFailed: false };
    expect(angel.current()).toEqual({ ...state, problem });

    // The server answers that nothing changed, which is a success, too.
    server.overrides.shifts = null;
    await angel.refresh();
    expect(angel.current()).toEqual({ ...state, problem: null });

    server.titles.shifts = "second";
    await angel.refresh();
    expect(titles(angel.current()).shifts).toEqual(["second"]);
  },
);

test("does not take the key for invalid when only the news are refused", async () => {
  const { angel, server } = await connected();
  const { news } = angel.current();

  server.overrides.news = async () =>
    new Response(feedOf("no"), { status: 403 });
  server.titles.shifts = "second";
  await angel.refresh();
  const { shifts } = angel.current();
  expect(titles(angel.current()).shifts).toEqual(["second"]);
  const state = { connected: true, shifts, news, problem: null };
  expect(angel.current()).toEqual({ ...state, newsFailed: true });

  server.overrides.news = null;
  await angel.refresh();
  expect(angel.current()).toEqual({ ...state, newsFailed: false });
});

/** Holds back answers until the returned functions are called. */
function heldBack(
  server: ReturnType<typeof engelsystem>["server"],
  name: Name,
) {
  const answers: ((response: Response) => void)[] = [];
  server.overrides[name] = () =>
    new Promise((respond) => answers.push(respond));
  return answers;
}

test("connects without waiting for the news or needing them", async () => {
  const { server, start } = setUp();
  const answers = heldBack(server, "news");
  const angel = start();
  await angel.load();

  expect(await angel.connect(key)).toBeNull();
  const state = angel.current();
  expect(titles(state).shifts).toEqual(["first"]);
  expect(state).toMatchObject({ news: null, newsFailed: false });

  await vi.waitFor(() => expect(answers).toHaveLength(1));
  answers[0]?.(new Response(null, { status: 403 }));
  await vi.waitFor(() =>
    expect(angel.current()).toEqual({ ...state, newsFailed: true }),
  );
});

test("waits only for the document that is asked for", async () => {
  const { angel, server } = await connected();
  heldBack(server, "news");
  server.titles.shifts = "second";

  await angel.refresh("shifts");
  expect(titles(angel.current()).shifts).toEqual(["second"]);
});

test("only asks again on its own when a request is due", async () => {
  const { angel, device, server } = await connected();
  device.limiter.run = async (name, rule, request, force) =>
    force ? alwaysDue.run(name, rule, request) : null;
  server.titles = { shifts: "second", news: "second" };
  const before = angel.current();

  await angel.refresh();
  expect(angel.current()).toBe(before);
  await angel.refresh("news");
  expect(titles(angel.current())).toEqual({
    shifts: titles(before).shifts,
    news: ["second"],
  });
});

test("does not ask again later for a pull during a request", async () => {
  const { angel, device, server } = await connected();
  const answers = heldBack(server, "shifts");
  const running = angel.refresh();
  await vi.waitFor(() => expect(answers).toHaveLength(1));
  const pulled = angel.refresh("shifts");
  answers[0]?.(new Response(null, { status: 304 }));
  await Promise.all([running, pulled]);

  const forces: (boolean | undefined)[] = [];
  device.limiter.run = async (_name, _rule, _request, force) => {
    forces.push(force);
    return null;
  };
  await angel.refresh();
  expect(forces).toEqual([false, false]);
});

test("still knows after a restart that the key was rejected", async () => {
  const { device, start } = await connected();
  device.limiter.run = async () => "rejected";

  const restarted = start();
  await restarted.load();
  await restarted.refresh();
  expect(restarted.current().problem).toBe("rejected");
});

test("forgets everything on disconnect, even during a running refresh", async () => {
  const { angel, device, server } = await connected();
  const shifts = heldBack(server, "shifts");
  const news = heldBack(server, "news");

  const running = angel.refresh();
  await vi.waitFor(() => expect([...shifts, ...news]).toHaveLength(2));
  await angel.disconnect();
  shifts[0]?.(new Response(exportOf("late")));
  news[0]?.(new Response(feedOf("late")));
  await running;

  expect(angel.current()).toEqual(disconnectedState);
  expect(device).toMatchObject(nothingStored);
});

test("removes the shifts and news even if the key cannot be removed", async () => {
  const { angel, device } = await connected();
  device.keys.remove = async () => {
    throw new Error("keychain");
  };

  await expect(angel.disconnect()).rejects.toThrow("keychain");
  expect(device.stored).toEqual(nothingStored.stored);
});

test("tries again when a refresh fails that was requested twice", async () => {
  const { angel, server } = await connected();
  const answers = heldBack(server, "shifts");

  const first = angel.refresh();
  await vi.waitFor(() => expect(answers).toHaveLength(1));
  const second = angel.refresh();
  server.overrides.shifts = null;
  server.titles.shifts = "second";
  answers[0]?.(new Response(null, { status: 500 }));
  await Promise.all([first, second]);

  expect(angel.current().problem).toBeNull();
  expect(titles(angel.current()).shifts).toEqual(["second"]);
});

test("refreshes a new connection while requests of the old one hang", async () => {
  const { angel, server } = await connected();
  const shifts = heldBack(server, "shifts");
  const news = heldBack(server, "news");
  const old = angel.refresh();
  await vi.waitFor(() => expect([...shifts, ...news]).toHaveLength(2));

  await angel.disconnect();
  server.overrides = { shifts: null, news: null };
  await angel.connect(key);
  await newsArrived(angel);
  server.titles = { shifts: "second", news: "second" };
  await angel.refresh();
  const second = { shifts: ["second"], news: ["second"] };
  expect(titles(angel.current())).toEqual(second);

  shifts[0]?.(new Response(exportOf("late")));
  news[0]?.(new Response(feedOf("late")));
  await old;
  expect(titles(angel.current())).toEqual(second);
});

test("gives subscribers a new state for a change", async () => {
  const { angel, server } = await connected();
  const seen: AngelState[] = [];
  const unsubscribe = angel.subscribe(() => {
    seen.push(angel.current());
  });
  const before = angel.current();
  expect(angel.current()).toBe(before);

  server.titles.shifts = "second";
  await angel.refresh();
  // React skips the update if the object stays the same.
  expect(angel.current()).not.toBe(before);
  expect(seen.at(-1)).toBe(angel.current());

  unsubscribe();
  const count = seen.length;
  await angel.disconnect();
  expect(seen).toHaveLength(count);
});
