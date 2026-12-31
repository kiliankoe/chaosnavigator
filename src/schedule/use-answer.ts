import { useCallback, useEffect, useSyncExternalStore } from "react";
import type { Parse } from "./download";

type Answer<T> =
  | { content: T; problem: null }
  | { content: null; problem: "unknown" | "failed" | null };

const TIMEOUT_MS = 30_000;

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
  url: string,
  parse: Parse<T>,
  options: RequestInit | undefined,
): Promise<Answer<T>> {
  try {
    const response = await fetch(url, {
      ...options,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 404) return { content: null, problem: "unknown" };
    if (!response.ok) return { content: null, problem: "failed" };
    return { content: parse(await response.text()), problem: null };
  } catch {
    return { content: null, problem: "failed" };
  }
}

/**
 * Asks a server about the one thing someone is looking at, or nothing without
 * an address. Not limited like other downloads, because nothing is asked again
 * without a tap. Screens that ask for the same share the answer.
 */
export function useAnswer<T>(
  url: string | null,
  parse: Parse<T>,
  /** Has to stay the same object as long as the body is the same. */
  options?: RequestInit,
) {
  const key = `${url} ${options?.body ?? ""}`;
  const answer = useSyncExternalStore(subscribe, () => answers.get(key)) as
    | Answer<T>
    | undefined;

  const request = useCallback(
    async (isRetry: boolean) => {
      const known = answers.get(key);
      if (!url || known === PENDING) return;
      if (known?.content && !isRetry) return;
      keep(key, PENDING);
      keep(key, await ask(url, parse, options));
    },
    [key, url, parse, options],
  );
  useEffect(() => {
    request(false);
  }, [request]);

  return { ...(answer ?? PENDING), retry: () => request(true) };
}
