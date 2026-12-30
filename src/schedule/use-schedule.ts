import { createContext, use } from "react";
import type { Profiles } from "./profiles";
import type { Schedule } from "./schedule";

type ScheduleState = {
  schedule: Schedule | null;
  /** Loaded after the schedule, and does not cover everyone in it. */
  profiles: Profiles | null;
  /** The last download failed. An older schedule may still be available. */
  failed: boolean;
  refresh: () => Promise<void>;
};

export const ScheduleContext = createContext<ScheduleState | null>(null);

export function useSchedule(): ScheduleState {
  const state = use(ScheduleContext);
  if (!state) throw new Error("useSchedule needs a ScheduleProvider");
  return state;
}
