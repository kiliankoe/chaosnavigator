import { Stack, useLocalSearchParams } from "expo-router";
import { FlatList } from "react-native";
import { ELSEWHERE, elsewhere, groupByHour } from "@/calendar/layout";
import { formatTime } from "@/schedule/format";
import { useSchedule } from "@/schedule/use-schedule";
import { SessionRow } from "@/sessions/session-row";

export default function HourScreen() {
  const params = useLocalSearchParams<{ column: string; start: string }>();
  const start = Number(params.start);
  const { schedule } = useSchedule();
  if (!schedule) return null;

  const room = schedule.rooms.find(({ id }) => id === params.column);
  const groups =
    params.column === ELSEWHERE
      ? elsewhere(schedule)
      : groupByHour(
          schedule.sessions.filter(({ roomId }) => roomId === params.column),
        );
  const hour = groups.find((group) => group.start === start);

  return (
    <>
      <Stack.Screen
        options={{
          title: `${room?.name ?? "Elsewhere"}, ${formatTime(start, schedule.timeZone)}`,
        }}
      />
      <FlatList
        data={hour?.sessions}
        keyExtractor={(session) => session.id}
        renderItem={({ item }) => (
          <SessionRow session={item} schedule={schedule} />
        )}
        contentInsetAdjustmentBehavior="automatic"
      />
    </>
  );
}
