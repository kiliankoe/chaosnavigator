import { useEffect, useState } from "react";

// Lets development replay any moment of a past congress, see .env.example.
const replayFrom = __DEV__
  ? Date.parse(process.env.EXPO_PUBLIC_NOW ?? "")
  : Number.NaN;
const offset = Number.isNaN(replayFrom) ? 0 : replayFrom - Date.now();

/** The current time. Use it instead of `Date.now()` for anything visible. */
export function now(): number {
  return Date.now() + offset;
}

export function useNow(): number {
  const [time, setTime] = useState(now);

  useEffect(() => {
    const timer = setInterval(() => setTime(now()), 15_000);
    return () => clearInterval(timer);
  }, []);

  return time;
}
