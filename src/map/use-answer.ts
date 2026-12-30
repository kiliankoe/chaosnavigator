import { useCallback, useEffect, useSyncExternalStore } from "react";
import config from "@/config/config.json";
import type { Parse } from "@/schedule/download";
import { C3NAV_OPTIONS } from "./c3nav";

type Answer<T> =
  | { content: T; problem: null }
  | { content: null; problem: "unknown" | "failed" | null };

const PENDING: Answer<never> = { content: null, problem: null };

// For as long as the app runs, so that looking at a place again asks no one.
const answers = new Map<string, Answer<unknown>>();
const listeners = new Set<() => void>();

function keep(key: string, answer: Answer<unknown>) {
  answers.set(key, answer);
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

async function ask<T>(
  path: string,
  parse: Parse<T>,
  body: string | undefined,
): Promise<Answer<T>> {
  try {
    // Not from the recordings, since there are too many places to record.
    const response = await fetch(`${config.c3navUrl}/api/v2${path}`, {
      ...C3NAV_OPTIONS,
      ...(body && {
        method: "POST",
        headers: {
          ...C3NAV_OPTIONS.headers,
          "Content-Type": "application/json",
        },
        body,
      }),
      signal: AbortSignal.timeout(C3NAV_OPTIONS.timeoutMs),
    });
    if (response.status === 404) return { content: null, problem: "unknown" };
    if (!response.ok) return { content: null, problem: "failed" };
    return { content: parse(await response.text()), problem: null };
  } catch {
    return { content: null, problem: "failed" };
  }
}

/**
 * Asks c3nav about the one thing someone is looking at, or nothing without a
 * path. Not limited like other downloads, because nothing is asked again
 * without a tap. Screens that ask for the same share the answer.
 */
export function useAnswer<T>(
  path: string | null,
  parse: Parse<T>,
  body?: string,
) {
  const key = `${path} ${body ?? ""}`;
  const answer = useSyncExternalStore(subscribe, () => answers.get(key)) as
    | Answer<T>
    | undefined;

  const request = useCallback(
    async (isRetry: boolean) => {
      const known = answers.get(key);
      if (!path || known === PENDING) return;
      if (known?.content && !isRetry) return;
      keep(key, PENDING);
      keep(key, await ask(path, parse, body));
    },
    [key, path, parse, body],
  );
  useEffect(() => {
    request(false);
  }, [request]);

  return { ...(answer ?? PENDING), retry: () => request(true) };
}
