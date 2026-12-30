import { type ReactNode, useCallback, useEffect } from "react";
import { AppState } from "react-native";
import config from "@/config/config.json";
import { parseProfiles } from "./profiles";
import { parseSchedule } from "./schedule";
import { fileStorage } from "./storage";
import { useDownload } from "./use-download";
import { ScheduleContext } from "./use-schedule";

const scheduleStorage = fileStorage("schedule.txt");
const profileStorage = fileStorage("profiles.txt");

export function ScheduleProvider({ children }: { children: ReactNode }) {
  const {
    content: schedule,
    failed,
    load: loadSchedule,
    refresh: refreshSchedule,
  } = useDownload(config.scheduleUrl, scheduleStorage, parseSchedule);
  const {
    content: profiles,
    load: loadProfiles,
    refresh: refreshProfiles,
  } = useDownload(config.profilesUrl, profileStorage, parseProfiles);

  const refresh = useCallback(async () => {
    // One after the other, so that the schedule gets all of a slow network.
    await refreshSchedule();
    await refreshProfiles();
  }, [refreshSchedule, refreshProfiles]);

  useEffect(() => {
    // Parsing blocks the app, and the schedule is needed first.
    loadSchedule().then(loadProfiles);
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
  }, [loadSchedule, loadProfiles, refresh]);

  return (
    <ScheduleContext value={{ schedule, profiles, failed, refresh }}>
      {children}
    </ScheduleContext>
  );
}
