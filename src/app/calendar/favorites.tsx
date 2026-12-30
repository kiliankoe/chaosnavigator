import { useTheme } from "expo-router";
import { SectionList, StyleSheet, Text } from "react-native";
import { useNow } from "@/clock";
import { BesideTabBar } from "@/components/beside-tab-bar";
import { SectionTitle } from "@/components/section-title";
import { agenda } from "@/favorites/agenda";
import { useFavorites } from "@/favorites/use-favorites";
import { formatDay } from "@/schedule/format";
import { useSchedule } from "@/schedule/use-schedule";
import { SessionRow } from "@/sessions/session-row";

export default function FavoritesScreen() {
  const { schedule } = useSchedule();
  const { colors } = useTheme();
  const favorites = useFavorites();
  const now = useNow();
  if (!schedule) return null;

  const sections = agenda(schedule, favorites, now).map(({ day, sessions }) => {
    const title = day ? formatDay(day) : "Ended";
    return { key: title, title, data: sessions };
  });

  return (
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
        ListEmptyComponent={
          <Text style={[styles.message, { color: colors.text }]}>
            Tap the star of a session to add it to your favorites.
          </Text>
        }
      />
    </BesideTabBar>
  );
}

const styles = StyleSheet.create({
  message: { padding: 24, textAlign: "center", fontSize: 17, opacity: 0.6 },
});
