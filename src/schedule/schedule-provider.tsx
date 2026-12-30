import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { AppState } from "react-native";
import config from "@/config/config.json";
import { loadStoredSchedule, refreshSchedule } from "./refresh";
import type { Schedule } from "./schedule";
import { fileStorage } from "./storage";
import { ScheduleContext } from "./use-schedule";

export function ScheduleProvider({ children }: { children: ReactNode }) {
  const [schedule, setSchedule] = useState<Schedule | null>(null);
  const [failed, setFailed] = useState(false);

  const etag = useRef<string | null>(null);
  const refreshing = useRef(false);
  const requested = useRef(false);

  const refresh = useCallback(async () => {
    requested.current = true;
    if (refreshing.current) return;
    refreshing.current = true;
    setFailed(false);

    let succeeded = false;
    // iOS suspends a download with the app. When it fails after the return, the
    // refresh requested by returning takes its place.
    while (requested.current && !succeeded) {
      requested.current = false;
      try {
        const update = await refreshSchedule(
          config.scheduleUrl,
          etag.current,
          fileStorage,
          fetch,
        );
        if (update) {
          etag.current = update.etag;
          setSchedule(update.schedule);
        }
        succeeded = true;
      } catch {
        // Tried again if requested meanwhile.
      }
    }
    setFailed(!succeeded);
    refreshing.current = false;
  }, []);

  useEffect(() => {
    loadStoredSchedule(fileStorage).then((stored) => {
      if (stored) {
        etag.current = stored.etag;
        setSchedule(stored.schedule);
      }
      return refresh();
    });

    // iOS also reports "active" after a glance at the Control Center.
    let wasInBackground = false;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "background") wasInBackground = true;
      if (state !== "active" || !wasInBackground) return;
      wasInBackground = false;
      refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  return (
    <ScheduleContext value={{ schedule, failed, refresh }}>
      {children}
    </ScheduleContext>
  );
}
