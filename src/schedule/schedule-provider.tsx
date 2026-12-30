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
// The schedule changes all the time during an event, people hardly do.
const SCHEDULE_RULE = { maxAge: 15 * 60_000 };
const PROFILE_RULE = { maxAge: 6 * 60 * 60_000 };
const readSchedule = fromJson(parseSchedule);
const readProfiles = fromJson(parseProfiles);

export function ScheduleProvider({ children }: { children: ReactNode }) {
  const {
    content: schedule,
    failed,
    load: loadSchedule,
    refresh: refreshSchedule,
    retry,
  } = useDownload(
    source(config.scheduleUrl),
    scheduleStorage,
    readSchedule,
    SCHEDULE_RULE,
  );
  const {
    content: profiles,
    load: loadProfiles,
    refresh: refreshProfiles,
  } = useDownload(
    source(config.profilesUrl),
    profileStorage,
    readProfiles,
    PROFILE_RULE,
  );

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
    <ScheduleContext value={{ schedule, profiles, failed, retry }}>
      {children}
    </ScheduleContext>
  );
}
