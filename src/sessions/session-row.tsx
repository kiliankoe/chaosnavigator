import { useTheme } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import type { Tab } from "@/components/tab";
import { FavoriteStar } from "@/favorites/favorite-star";
import { useIsFavorite } from "@/favorites/use-favorites";
import { useHasRecording } from "@/media/use-media";
import { formatPeriod } from "@/schedule/format";
import type { Schedule, Session } from "@/schedule/schedule";
import { SessionLink } from "./session-link";

export function SessionRow({
  session,
  schedule,
  now,
  tab,
  saysEnded = true,
}: {
  session: Session;
  schedule: Schedule;
  now: number;
  /** The tab whose stack opens the details. */
  tab: Tab;
  /** Not needed below a heading that says so. */
  saysEnded?: boolean;
}) {
  const { colors } = useTheme();
  const time = formatPeriod(session, schedule);
  const hasEnded = session.end <= now;
  const hasRecording = useHasRecording(session, now);
  const isFavorite = useIsFavorite(session.id);

  return (
    <SessionLink
      session={session}
      tab={tab}
      style={[styles.row, { borderColor: colors.border }]}
    >
      <View style={styles.heading}>
        <Text
          style={[
            styles.title,
            { color: colors.text, opacity: hasEnded ? 0.6 : 1 },
          ]}
        >
          {session.title}
        </Text>
        {isFavorite ? (
          <View accessible accessibilityLabel="Favorite">
            <FavoriteStar size={17} />
          </View>
        ) : null}
      </View>
      {session.people.length > 0 ? (
        <Text style={[styles.detail, { color: colors.text }]}>
          {session.people.map(({ name }) => name).join(", ")}
        </Text>
      ) : null}
      {hasRecording ? (
        <Text style={[styles.recording, { color: colors.primary }]}>
          Recording available
        </Text>
      ) : null}
      <Text style={[styles.detail, { color: colors.text }]}>
        {[hasEnded && saysEnded && "Ended", time, session.place]
          .filter(Boolean)
          .join(" · ")}
      </Text>
    </SessionLink>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingVertical: 12,
    marginHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  heading: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { flex: 1, fontSize: 17 },
  recording: { fontSize: 15 },
  detail: { fontSize: 15, opacity: 0.6 },
});
