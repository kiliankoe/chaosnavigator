import { useTheme } from "expo-router";
import { SectionList, StyleSheet, Text } from "react-native";
import { ShiftRow } from "@/angel/shift-row";
import { useAngel } from "@/angel/use-angel";
import { agenda } from "@/calendar/agenda";
import type { TimeSpan } from "@/calendar/layout";
import { useNow } from "@/clock";
import { BesideTabBar } from "@/components/beside-tab-bar";
import { SectionTitle } from "@/components/section-title";
import { useFavorites } from "@/favorites/use-favorites";
import { formatDay } from "@/schedule/format";
import { useSchedule } from "@/schedule/use-schedule";
import { SessionRow } from "@/sessions/session-row";

/** Lists the favorite sessions and the shifts together. */
export default function PlanScreen() {
  const { schedule } = useSchedule();
  const { colors } = useTheme();
  const favorites = useFavorites();
  const { shifts } = useAngel();
  const now = useNow();
  if (!schedule) return null;

  const entries = [
    ...schedule.sessions
      .filter(({ id }) => favorites.has(id))
      .map((session) => ({ ...timesOf(session), session, shift: null })),
    ...(shifts ?? []).map((shift) => ({
      ...timesOf(shift),
      session: null,
      shift,
    })),
  ];
  const sections = agenda(schedule.days, entries, now).map(
    ({ day, hasEnded, data }) => ({
      title: hasEnded ? `${formatDay(day)}, ended` : formatDay(day),
      data,
    }),
  );

  return (
    <BesideTabBar>
      <SectionList
        sections={sections}
        keyExtractor={({ id }) => id}
        renderItem={({ item }) =>
          item.shift ? (
            <ShiftRow
              shift={item.shift}
              schedule={schedule}
              now={now}
              tab="calendar"
              saysEnded={false}
            />
          ) : (
            <SessionRow
              session={item.session}
              schedule={schedule}
              now={now}
              tab="calendar"
              saysEnded={false}
            />
          )
        }
        renderSectionHeader={({ section }) => (
          <SectionTitle title={section.title} />
        )}
        stickySectionHeadersEnabled={false}
        contentInsetAdjustmentBehavior="automatic"
        ListEmptyComponent={
          <Text style={[styles.message, { color: colors.text }]}>
            Your favorite sessions and angel shifts appear here. Tap the star of
            a session to add it.
          </Text>
        }
      />
    </BesideTabBar>
  );
}

function timesOf({ id, start, end }: { id: string } & TimeSpan) {
  return { id, start, end };
}

const styles = StyleSheet.create({
  message: { padding: 24, textAlign: "center", fontSize: 17, opacity: 0.6 },
});
