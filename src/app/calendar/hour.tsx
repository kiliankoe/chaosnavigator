import { Stack, useLocalSearchParams } from "expo-router";
import { SectionList } from "react-native";
import { ELSEWHERE, elsewhere, groupByHour } from "@/calendar/layout";
import { useNow } from "@/clock";
import { BesideTabBar } from "@/components/beside-tab-bar";
import { SectionTitle } from "@/components/section-title";
import { formatTime } from "@/schedule/format";
import { useSchedule } from "@/schedule/use-schedule";
import { SessionRow } from "@/sessions/session-row";

export default function HourScreen() {
  const params = useLocalSearchParams<{ column: string; start: string }>();
  const start = Number(params.start);
  const { schedule } = useSchedule();
  const now = useNow();
  if (!schedule) return null;

  const room = schedule.rooms.find(({ id }) => id === params.column);
  const groups =
    params.column === ELSEWHERE
      ? elsewhere(schedule)
      : groupByHour(
          schedule.sessions.filter(({ roomId }) => roomId === params.column),
        );
  const hour = groups.find((group) => group.start === start);
  const sections = [
    { title: "Starting this hour", data: hour?.sessions ?? [] },
    { title: "Already running", data: hour?.running ?? [] },
  ].filter(({ data }) => data.length > 0);

  return (
    <>
      <Stack.Screen
        options={{
          title: `${room?.name ?? "Elsewhere"}, ${formatTime(start, schedule.timeZone)}`,
        }}
      />
      <BesideTabBar>
        <SectionList
          sections={sections}
          keyExtractor={(session) => session.id}
          renderItem={({ item }) => (
            <SessionRow
              session={item}
              schedule={schedule}
              now={now}
              tab="calendar"
            />
          )}
          renderSectionHeader={({ section }) => (
            <SectionTitle>{section.title}</SectionTitle>
          )}
          stickySectionHeadersEnabled={false}
          contentInsetAdjustmentBehavior="automatic"
        />
      </BesideTabBar>
    </>
  );
}
