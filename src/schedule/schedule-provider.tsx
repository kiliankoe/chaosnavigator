import { type ReactNode, useEffect } from "react";
import { AppState } from "react-native";
import config from "@/config/config.json";
import { parseSchedule } from "./schedule";
import { fileStorage } from "./storage";
import { useDownload } from "./use-download";
import { ScheduleContext } from "./use-schedule";

const scheduleStorage = fileStorage("schedule.txt");

export function ScheduleProvider({ children }: { children: ReactNode }) {
  const {
    content: schedule,
    failed,
    refresh,
  } = useDownload(config.scheduleUrl, scheduleStorage, parseSchedule);
  useEffect(() => {
    refresh();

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
