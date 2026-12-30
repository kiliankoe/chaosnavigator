import { type ReactNode, useCallback, useEffect } from "react";
import { useOnReturn } from "@/components/use-on-return";
import config from "@/config/config.json";
import { source } from "@/config/source";
import { fromJson } from "./download";
import { parseProfiles } from "./profiles";
import { parseSchedule } from "./schedule";
import { fileStorage } from "./storage";
import { useDownload } from "./use-download";
import { ScheduleContext } from "./use-schedule";

const scheduleStorage = fileStorage("schedule.txt");
const profileStorage = fileStorage("profiles.txt");
const readSchedule = fromJson(parseSchedule);
const readProfiles = fromJson(parseProfiles);

export function ScheduleProvider({ children }: { children: ReactNode }) {
  const {
    content: schedule,
    failed,
    load: loadSchedule,
    refresh: refreshSchedule,
  } = useDownload(source(config.scheduleUrl), scheduleStorage, readSchedule);
  const {
    content: profiles,
    load: loadProfiles,
    refresh: refreshProfiles,
  } = useDownload(source(config.profilesUrl), profileStorage, readProfiles);

  const refresh = useCallback(async () => {
    // One after the other, so that the schedule gets all of a slow network.
    await refreshSchedule();
    await refreshProfiles();
  }, [refreshSchedule, refreshProfiles]);

  useEffect(() => {
    // Parsing blocks the app, and the schedule is needed first.
    loadSchedule().then(loadProfiles);
    refresh();
  }, [loadSchedule, loadProfiles, refresh]);
  useOnReturn(refresh);

  return (
    <ScheduleContext value={{ schedule, profiles, failed, refresh }}>
      {children}
    </ScheduleContext>
  );
}
