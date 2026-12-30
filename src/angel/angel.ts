import {
  download,
  fromJson,
  loadStored,
  type Parse,
  type Storage,
  type Stored,
  type Version,
} from "@/schedule/download";
import { type News, parseNews } from "./news";
import { parseShifts, type Shift } from "./shifts";

export type KeyStore = {
  read(): Promise<string | null>;
  write(key: string): Promise<void>;
  remove(): Promise<void>;
};

export type RemovableStorage = Storage & { remove(): Promise<void> };

/** `rejected`: the key is not valid, or not anymore. `failed`: all else. */
export type Problem = "rejected" | "failed";

export type AngelState = {
  /** Null until `load` has looked for a key. */
  connected: boolean | null;
  /** Null while not known. */
  shifts: Shift[] | null;
  /** Null while not known. */
  news: News[] | null;
  /**
   * Why the last download of the shifts failed. Older shifts may still be
   * available.
   */
  problem: Problem | null;
  /** Says nothing about the key, since news need a permission of their own. */
  newsFailed: boolean;
};

export type Angel = {
  /** The same object until something changes. */
  current(): AngelState;
  /** Returns the function that ends the subscription. */
  subscribe(listener: () => void): () => void;
  /** Reads the key and what is stored, without downloading. */
  load(): Promise<void>;
  /**
   * Downloads all if connected. Joins a running refresh. Resolves when all is
   * done, or only what is awaited. Never rejects.
   */
  refresh(awaited?: "shifts" | "news"): Promise<void>;
  /**
   * For when not connected. Keeps the key only if it works. Resolves to the
   * problem, if any, without waiting for the news.
   */
  connect(key: string): Promise<Problem | null>;
  /** Forgets the key and all content. Rejects if some stays on the device. */
  disconnect(): Promise<void>;
};

const DISCONNECTED: AngelState = {
  connected: false,
  shifts: null,
  news: null,
  problem: null,
  newsFailed: false,
};

/** The connection to the Engelsystem: the angel's own shifts, and the news. */
export function createAngel({
  urls,
  keys,
  storages,
  fetch,
}: {
  urls: { shifts: string; news: string };
  keys: KeyStore;
  storages: { shifts: RemovableStorage; news: RemovableStorage };
  fetch: typeof globalThis.fetch;
}): Angel {
  let state: AngelState = { ...DISCONNECTED, connected: null };
  let connection: { key: string } | null = null;
  const listeners = new Set<() => void>();

  const update = (change: Partial<AngelState>) => {
    state = { ...state, ...change };
    for (const listener of listeners) listener();
  };

  // One change after the other, so that a disconnect also removes what was
  // still being written when it started.
  let changes = Promise.resolve();
  const changeDevice = (change: () => Promise<void>) => {
    const result = changes.then(change);
    changes = result.catch(() => undefined);
    return result;
  };

  /** A download that needs the key. */
  const createDocument = <T>(
    url: string,
    storage: RemovableStorage,
    parse: Parse<T>,
    show: (content: T) => void,
    showProblem: (problem: Problem | null) => void,
  ) => {
    let etag: string | null = null;
    let refreshing: Promise<void> | null = null;
    let requested = false;

    /** Without a version when nothing changed since the last one. */
    const fetchVersion = async (key: string) => {
      let status = 0;
      let body: Stored | null = null;
      try {
        const version = await download(
          url,
          etag,
          {
            read: async () => null,
            // Only stored once it is clear that the key is still wanted.
            write: async (stored) => {
              body = stored;
            },
          },
          parse,
          async (address, init) => {
            const response = await fetch(address, {
              ...init,
              headers: {
                ...init?.headers,
                // As part of the address, the key would end up in logs.
                "x-api-key": key,
                // iOS caches requests with their headers. Debug builds do so
                // regardless, because of their network inspector.
                "Cache-Control": "no-store",
              },
              // iOS would send the key to the new address as well.
              redirect: "error",
              // A session would outlast the connection.
              credentials: "omit",
            });
            status = response.status;
            return response;
          },
        );
        return { problem: null, version, body: body as Stored | null };
      } catch {
        const problem: Problem = status === 403 ? "rejected" : "failed";
        return { problem, version: null, body: null };
      }
    };

    const keep = async (version: Version<T>, body: Stored) => {
      const used = connection;
      etag = version.etag;
      show(version.content);
      // Without space to store it, the content is still worth showing.
      await changeDevice(async () => {
        if (connection === used) await storage.write(body);
      }).catch(() => undefined);
    };

    /** Resolves to the problem, if any. */
    const refreshOnce = async () => {
      if (!connection) return null;
      const used = connection;
      const { problem, version, body } = await fetchVersion(used.key);
      // Disconnected meanwhile.
      if (connection !== used) return null;
      if (version && body) await keep(version, body);
      return problem;
    };

    const refreshRequested = async () => {
      let problem: Problem | null = null;
      // iOS suspends a download with the app. When it fails after the return,
      // the refresh requested by returning takes its place.
      do {
        requested = false;
        problem = await refreshOnce();
      } while (requested && problem);
      return problem;
    };

    return {
      fetchVersion,
      keep,

      async load() {
        const stored = await loadStored(storage, parse);
        etag = stored?.etag ?? null;
        return stored?.content ?? null;
      },

      refresh() {
        requested = true;
        if (refreshing) return refreshing;
        const run = refreshRequested().then((problem) => {
          // Disconnected meanwhile.
          if (refreshing !== run) return;
          refreshing = null;
          showProblem(problem);
        });
        refreshing = run;
        return run;
      },

      /** A new connection starts over, without waiting for old requests. */
      reset() {
        etag = null;
        refreshing = null;
      },
    };
  };

  const shiftDocument = createDocument(
    urls.shifts,
    storages.shifts,
    fromJson(parseShifts),
    (shifts) => update({ shifts }),
    (problem) => {
      if (problem !== state.problem) update({ problem });
    },
  );
  const newsDocument = createDocument(
    urls.news,
    storages.news,
    parseNews,
    (news) => update({ news }),
    (problem) => {
      const newsFailed = problem !== null;
      if (newsFailed !== state.newsFailed) update({ newsFailed });
    },
  );

  return {
    current: () => state,

    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    async load() {
      const key = await keys.read().catch(() => null);
      if (!key) {
        update(DISCONNECTED);
        return;
      }
      const [shifts, news] = await Promise.all([
        shiftDocument.load(),
        newsDocument.load(),
      ]);
      connection = { key };
      update({ ...DISCONNECTED, connected: true, shifts, news });
    },

    async refresh(awaited) {
      const shifts = shiftDocument.refresh();
      const news = newsDocument.refresh();
      if (awaited !== "news") await shifts;
      if (awaited !== "shifts") await news;
    },

    async connect(key) {
      const { problem, version, body } = await shiftDocument.fetchVersion(key);
      if (problem) return problem;
      if (!version || !body) return "failed";
      try {
        await changeDevice(() => keys.write(key));
      } catch {
        return "failed";
      }
      connection = { key };
      update({ ...DISCONNECTED, connected: true, shifts: version.content });
      newsDocument.refresh();
      await shiftDocument.keep(version, body);
      return null;
    },

    async disconnect() {
      connection = null;
      shiftDocument.reset();
      newsDocument.reset();
      update(DISCONNECTED);
      await changeDevice(async () => {
        await storages.shifts.remove();
        await storages.news.remove();
        // Last, since without a key there is no way to disconnect again.
        await keys.remove();
      });
    },
  };
}
