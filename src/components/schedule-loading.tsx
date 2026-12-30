import { useSchedule } from "@/schedule/use-schedule";
import { Loading } from "./loading";

/** Stands in for a screen until there is a schedule to show. */
export function ScheduleLoading() {
  const { failed, retry } = useSchedule();

  return (
    <Loading
      failed={failed}
      message="The schedule could not be loaded."
      onRetry={retry}
    />
  );
}
