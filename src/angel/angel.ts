import {
  download,
  loadStored,
  type Storage,
  type Stored,
} from "@/schedule/download";
import { parseShifts, type Shift } from "./shifts";

export type KeyStore = {
  read(): Promise<string | null>;
  write(key: string): Promise<void>;
  remove(): Promise<void>;
};

export type ShiftStorage = Storage & { remove(): Promise<void> };

/** `rejected`: the key is not valid, or not anymore. `failed`: all else. */
export type Problem = "rejected" | "failed";

export type AngelState = {
  /** Null until `load` has looked for a key. */
  connected: boolean | null;
  /** Null while not known. */
  shifts: Shift[] | null;
  /** Why the last download failed. Older shifts may still be available. */
  problem: Problem | null;
};

export type Angel = {
  /** The same object until something changes. */
  current(): AngelState;
  /** Returns the function that ends the subscription. */
  subscribe(listener: () => void): () => void;
  /** Reads the key and the stored shifts, without downloading. */
  load(): Promise<void>;
  /** Downloads the shifts if connected. Joins a running refresh. Never rejects. */
  refresh(): Promise<void>;
  /**
   * For when not connected. Keeps the key only if it works. Resolves to the
   * problem, if any.
   */
  connect(key: string): Promise<Problem | null>;
  /** Forgets the key and the shifts. Rejects if one stays on the device. */
  disconnect(): Promise<void>;
};

const DISCONNECTED = { connected: false, shifts: null, problem: null };

/** The connection to the Engelsystem, which lists the angel's own shifts. */
export function createAngel({
  url,
  keys,
  storage,
  fetch,
}: {
  url: string;
  keys: KeyStore;
  storage: ShiftStorage;
  fetch: typeof globalThis.fetch;
}): Angel {
  let state: AngelState = { connected: null, shifts: null, problem: null };
  let connection: { key: string; etag: string | null } | null = null;
  const listeners = new Set<() => void>();

  const update = (next: AngelState) => {
    state = next;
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

  /** Null when the shifts did not change since the version with the ETag. */
  const fetchShifts = async (key: string, etag: string | null) => {
    let status = 0;
    let body: Stored | null = null;
    try {
      const update = await download(
        url,
        etag,
        {
          read: async () => null,
          // Only stored once it is clear that the key is still wanted.
          write: async (stored) => {
            body = stored;
          },
        },
        parseShifts,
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
      return { problem: null, update, body: body as Stored | null };
    } catch {
      const problem: Problem = status === 403 ? "rejected" : "failed";
      return { problem, update: null, body: null };
    }
  };

  /** Resolves to the problem, if any. */
  const refreshOnce = async () => {
    if (!connection) return null;
    const used = connection;
    const {
      problem,
      update: version,
      body,
    } = await fetchShifts(used.key, used.etag);
    // Disconnected meanwhile.
    if (connection !== used) return null;
    if (version && body) {
      const next = { key: used.key, etag: version.etag };
      connection = next;
      update({ ...state, shifts: version.content });
      await changeDevice(async () => {
        if (connection === next) await storage.write(body);
      }).catch(() => undefined);
    }
    return problem;
  };

  let refreshing: Promise<void> | null = null;
  let requested = false;
  const refreshRequested = async () => {
    let problem: Problem | null = null;
    // iOS suspends a download with the app. When it fails after the return, the
    // refresh requested by returning takes its place.
    do {
      requested = false;
      problem = await refreshOnce();
    } while (requested && problem);
    return problem;
  };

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
      const stored = await loadStored(storage, parseShifts);
      connection = { key, etag: stored?.etag ?? null };
      update({
        connected: true,
        shifts: stored?.content ?? null,
        problem: null,
      });
    },

    refresh() {
      requested = true;
      if (refreshing) return refreshing;
      const run = refreshRequested().then((problem) => {
        // Disconnected meanwhile.
        if (refreshing !== run) return;
        refreshing = null;
        if (problem !== state.problem) update({ ...state, problem });
      });
      refreshing = run;
      return run;
    },

    async connect(key) {
      const { problem, update: version, body } = await fetchShifts(key, null);
      if (problem) return problem;
      if (!version || !body) return "failed";
      try {
        await changeDevice(() => keys.write(key));
      } catch {
        return "failed";
      }
      connection = { key, etag: version.etag };
      update({ connected: true, shifts: version.content, problem: null });
      // Without space to store them, the shifts are still worth showing.
      await changeDevice(() => storage.write(body)).catch(() => undefined);
      return null;
    },

    async disconnect() {
      connection = null;
      // A new connection should not wait for a request of this one.
      refreshing = null;
      update(DISCONNECTED);
      await changeDevice(async () => {
        await storage.remove();
        // Last, since without a key there is no way to disconnect again.
        await keys.remove();
      });
    },
  };
}
