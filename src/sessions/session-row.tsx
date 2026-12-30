import { useRouter, useTheme } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";
import type { Tab } from "@/components/tab";
import { formatPeriod } from "@/schedule/format";
import type { Schedule, Session } from "@/schedule/schedule";

export function SessionRow({
  session,
  schedule,
  tab,
}: {
  session: Session;
  schedule: Schedule;
  /** The tab whose stack opens the details. */
  tab: Tab;
}) {
  const { colors } = useTheme();
  const router = useRouter();
  const time = formatPeriod(session, schedule);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() =>
        router.push({ pathname: `/${tab}/[id]`, params: { id: session.id } })
      }
      style={({ pressed }) => [
        styles.row,
        { borderColor: colors.border, opacity: pressed ? 0.5 : 1 },
      ]}
    >
      <Text
        style={[
          styles.title,
          { color: colors.text },
        ]}
      >
        {session.title}
      </Text>
      {session.people.length > 0 ? (
        <Text style={[styles.detail, { color: colors.text }]}>
          {session.people.map(({ name }) => name).join(", ")}
        </Text>
      ) : null}
      <Text style={[styles.detail, { color: colors.text }]}>
        {[time, session.place].filter(Boolean).join(" · ")}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingVertical: 12,
    marginHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  title: { fontSize: 17 },
  detail: { fontSize: 15, opacity: 0.6 },
});
