export const MIN_WAIT_MS = 5000;
export const MAX_WAIT_MS = 60_000;
/** An asking tile that has not reported by then counts as failed. */
export const REPORT_LIMIT_MS = 60_000;

export type WaitingTile = {
  /** Instead of a first request, for a tile that appears during an outage. */
  wait(): void;
  /** A download failed. The tile waits to load again. */
  failed(): void;
  succeeded(): void;
  /** The tile is gone, or was found on the device. */
  stop(): void;
};

/**
 * Decides when tiles are requested again after failures. During an outage, a
 * single tile asks for all of them.
 */
export type TileServer = {
  /**
   * After two different tiles have failed without a success since. One alone
   * can be broken.
   */
  isDown(): boolean;
  /** `load` requests the tile again. */
  createTile(load: () => void): WaitingTile;
  /** While paused, for a hidden map, nothing is loaded. */
  setPaused(isPaused: boolean): void;
};

type Entry = { load: () => void; failures: number; dueAt: number };

export function createTileServer(random: () => number): TileServer {
  const waiting = new Set<Entry>();
  const failedSinceSuccess = new Set<Entry>();
  let asking: Entry | null = null;
  let rounds = 0;
  /** While a tile asks, when its time to report is over. */
  let nextRoundAt = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let isPaused = false;

  const isDown = () => failedSinceSuccess.size > 1;

  const endOfWait = (failures: number) =>
    Date.now() +
    Math.min(MIN_WAIT_MS * 2 ** (failures - 1), MAX_WAIT_MS) *
      // Spreads out the requests of all phones.
      (0.5 + random());

  const startRound = () => {
    asking = null;
    rounds += 1;
    nextRoundAt = endOfWait(rounds);
  };

  const fail = (entry: Entry) => {
    const wasDown = isDown();
    failedSinceSuccess.add(entry);
    entry.failures += 1;
    entry.dueAt = endOfWait(entry.failures);
    waiting.add(entry);
    // Others that fail were requested before the outage was known.
    if (isDown() && (!wasDown || entry === asking)) startRound();
  };

  const load = (entry: Entry) => {
    waiting.delete(entry);
    entry.load();
  };

  const loadDue = () => {
    const now = Date.now();
    for (const entry of [...waiting]) if (entry.dueAt <= now) load(entry);
    return Math.min(...[...waiting].map(({ dueAt }) => dueAt));
  };

  const askOne = () => {
    if (Date.now() >= nextRoundAt) {
      if (asking) {
        fail(asking);
      } else {
        const [next] = [...waiting].sort((a, b) => a.failures - b.failures);
        if (!next) return Number.POSITIVE_INFINITY;
        asking = next;
        nextRoundAt = Date.now() + REPORT_LIMIT_MS;
        load(next);
      }
    }
    return nextRoundAt;
  };

  const update = () => {
    clearTimeout(timer);
    if (isPaused) return;
    const nextAt = isDown() ? askOne() : loadDue();
    if (Number.isFinite(nextAt)) {
      timer = setTimeout(update, Math.max(0, nextAt - Date.now()));
    }
  };

  return {
    isDown,

    createTile(load) {
      const entry: Entry = { load, failures: 0, dueAt: 0 };
      return {
        wait() {
          waiting.add(entry);
          update();
        },
        failed() {
          fail(entry);
          update();
        },
        succeeded() {
          entry.failures = 0;
          entry.dueAt = 0;
          waiting.delete(entry);
          failedSinceSuccess.clear();
          asking = null;
          rounds = 0;
          update();
        },
        stop() {
          waiting.delete(entry);
          if (asking === entry) {
            asking = null;
            nextRoundAt = 0;
          }
          update();
        },
      };
    },

    setPaused(paused) {
      isPaused = paused;
      update();
    },
  };
}
