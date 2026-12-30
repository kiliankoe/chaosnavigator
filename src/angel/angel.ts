import {
  download,
  fromJson,
  loadStored,
  type Parse,
  type Storage,
  type Stored,
  type Version,
} from "@/schedule/download";
import type { RequestLimiter } from "@/schedule/request-limiter";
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
   * Downloads what is due if connected. Joins a running refresh. Resolves when
   * all is done. With `awaited`, for when someone asks for a document, that one
   * is always downloaded, and only that one is waited for. Never rejects.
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

// Pulling down the list asks at any time.
const SHIFTS_MAX_AGE_MS = 5 * 60_000;
const NEWS_MAX_AGE_MS = 15 * 60_000;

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
  limiter,
  fetch,
}: {
  urls: { shifts: string; news: string };
  keys: KeyStore;
  storages: { shifts: RemovableStorage; news: RemovableStorage };
  limiter: RequestLimiter;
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
    maxAge: number,
    storage: RemovableStorage,
    parse: Parse<T>,
    show: (content: T) => void,
    showProblem: (problem: Problem | null) => void,
  ) => {
    let etag: string | null = null;
    let refreshing: Promise<void> | null = null;
    let requested = false;
    let forced = false;
    let hasContent = false;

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
      hasContent = true;
      show(version.content);
      // Without space to store it, the content is still worth showing.
      await changeDevice(async () => {
        if (connection === used) await storage.write(body);
      }).catch(() => undefined);
    };

    /** Resolves to the last problem, if any, even if nothing is sent now. */
    const ask = async (
      request: () => Promise<Problem | null>,
      force: boolean,
    ): Promise<Problem | null> => {
      const error = await limiter.run(
        url,
        { maxAge, isMissing: !hasContent },
        async () => {
          const problem = await request();
          if (problem) throw new Error(problem);
        },
        force,
      );
      if (error === null) return null;
      return error === "rejected" ? "rejected" : "failed";
    };

    const refreshRequested = async () => {
      let problem: Problem | null = null;
      let wasSent = false;
      // iOS suspends a download with the app. When it fails after the return,
      // the refresh requested by returning takes its place.
      do {
        const force = forced || wasSent;
        requested = false;
        forced = false;
        wasSent = false;
        const used = connection;
        if (!used) return null;
        problem = await ask(async () => {
          wasSent = true;
          const update = await fetchVersion(used.key);
          // Disconnected meanwhile.
          if (connection !== used) return null;
          if (update.version && update.body) {
            await keep(update.version, update.body);
          }
          return update.problem;
        }, force);
      } while (requested && (wasSent ? problem !== null : forced));
      // What was asked for during the last request is answered by it.
      forced = false;
      return problem;
    };

    return {
      keep,

      /** Asks with a key that is not in use yet. */
      async tryKey(key: string) {
        let version: Version<T> | null = null;
        let body: Stored | null = null;
        const problem = await ask(async () => {
          const update = await fetchVersion(key);
          ({ version, body } = update);
          return update.problem;
        }, true);
        return {
          problem,
          version: version as Version<T> | null,
          body: body as Stored | null,
        };
      },

      async load() {
        const stored = await loadStored(storage, parse);
        etag = stored?.etag ?? null;
        hasContent = stored !== null;
        return stored?.content ?? null;
      },

      /** `force` asks the server even if no request is due. */
      refresh(force = false) {
        requested = true;
        forced ||= force;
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
        hasContent = false;
        requested = false;
        forced = false;
        refreshing = null;
      },
    };
  };

  const shiftDocument = createDocument(
    urls.shifts,
    SHIFTS_MAX_AGE_MS,
    storages.shifts,
    fromJson(parseShifts),
    (shifts) => update({ shifts }),
    (problem) => {
      if (problem !== state.problem) update({ problem });
    },
  );
  const newsDocument = createDocument(
    urls.news,
    NEWS_MAX_AGE_MS,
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
      const shifts = shiftDocument.refresh(awaited === "shifts");
      const news = newsDocument.refresh(awaited === "news");
      if (awaited !== "news") await shifts;
      if (awaited !== "shifts") await news;
    },

    async connect(key) {
      const { problem, version, body } = await shiftDocument.tryKey(key);
      if (problem) return problem;
      if (!version || !body) return "failed";
      try {
        await changeDevice(() => keys.write(key));
      } catch {
        return "failed";
      }
      connection = { key };
      update({ ...DISCONNECTED, connected: true, shifts: version.content });
      newsDocument.refresh(true);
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
