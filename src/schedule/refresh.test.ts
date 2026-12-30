import { expect, onTestFinished, test, vi } from "vitest";
import {
  loadStoredSchedule,
  refreshSchedule,
  type ScheduleStorage,
  type StoredSchedule,
} from "./refresh";
import { sampleDocument } from "./sample";

const url = "https://example.org/schedule.json";

function version(title: string): StoredSchedule {
  // The indentation shows whether the body is stored exactly as sent.
  const body = JSON.stringify(sampleDocument([], { title }), null, 2);
  return { etag: `"${title}"`, body };
}

function storageWith(stored: StoredSchedule | null) {
  const storage = {
    stored,
    read: async () => storage.stored,
    write: async (schedule: StoredSchedule) => {
      storage.stored = schedule;
    },
  };
  return storage satisfies ScheduleStorage;
}

/** Answers conditional requests, so the tests need not inspect headers. */
function serverWith({ etag, body }: StoredSchedule, status = 200) {
  const respond: typeof fetch = async (input, init) => {
    const { headers } = new Request(input, init);
    if (etag !== null && headers.get("If-None-Match") === etag) {
      return new Response(null, { status: 304 });
    }
    return new Response(body, { status, headers: etag ? { ETag: etag } : {} });
  };
  return respond;
}

test.each([
  ["a first", null],
  ["a changed", version("old")],
])("stores %s schedule for offline use", async (_, stored) => {
  const storage = storageWith(stored);

  const update = await refreshSchedule(
    url,
    stored?.etag ?? null,
    storage,
    serverWith(version("new")),
  );

  expect(update?.etag).toBe(version("new").etag);
  expect(update?.schedule.title).toBe("new");
  expect(storage.stored).toEqual(version("new"));
  expect(await loadStoredSchedule(storage)).toEqual(update);
});

test("returns null when the schedule did not change", async () => {
  const storage = storageWith(version("old"));

  expect(
    await refreshSchedule(
      url,
      version("old").etag,
      storage,
      serverWith(version("old")),
    ),
  ).toBeNull();
  expect(storage.stored).toEqual(version("old"));
});

const offline: typeof fetch = async () => {
  throw new TypeError("offline");
};

test.each([
  ["the network is down", offline],
  // A usable body, so that only the status tells the failure.
  ["the server reports an error", serverWith(version("new"), 500)],
  ["the content is not JSON", serverWith({ etag: null, body: "<html>" })],
  ["the content is no schedule", serverWith({ etag: null, body: "{}" })],
])("rejects and keeps the stored version when %s", async (_, fetch) => {
  const storage = storageWith(version("old"));

  await expect(
    refreshSchedule(url, version("old").etag, storage, fetch),
  ).rejects.toThrow();
  expect((await loadStoredSchedule(storage))?.schedule.title).toBe("old");
});

test("has no stored schedule before the first download", async () => {
  expect(await loadStoredSchedule(storageWith(null))).toBeNull();
});

test.each(["{", "{}"])(
  "loads nothing when the stored version is unreadable: %s",
  async (body) => {
    expect(
      await loadStoredSchedule(storageWith({ etag: null, body })),
    ).toBeNull();
  },
);

const brokenStorage: ScheduleStorage = {
  read: async () => {
    throw new Error("broken disk");
  },
  write: async () => {
    throw new Error("full disk");
  },
};

test("works without a usable storage", async () => {
  expect(await loadStoredSchedule(brokenStorage)).toBeNull();

  const update = await refreshSchedule(
    url,
    null,
    brokenStorage,
    serverWith(version("new")),
  );
  expect(update?.schedule.title).toBe("new");
});

test("gives up on a server that never answers", async () => {
  vi.useFakeTimers();
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const silent: typeof fetch = (_, init) =>
    new Promise((_, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new Error("abort")));
    });

  const refresh = refreshSchedule(url, null, storageWith(null), silent);
  const outcome = expect(refresh).rejects.toThrow();
  await vi.advanceTimersByTimeAsync(5 * 60_000);
  await outcome;
});
