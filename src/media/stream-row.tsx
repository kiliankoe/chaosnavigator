import { Image } from "expo-image";
import { Link, useTheme } from "expo-router";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { formatTime } from "@/schedule/format";
import type { Schedule } from "@/schedule/schedule";
import type { Stream } from "./media";
import { sessionsAround } from "./program";

/** A live stream with what it shows, which leads to its player. */
export function StreamRow({
  stream: { slug, name, roomId, poster },
  schedule,
  now,
  pictureVersion,
}: {
  stream: Stream;
  schedule: Schedule;
  now: number;
  /** The picture is loaded again when this changes. */
  pictureVersion: number;
}) {
  const { colors } = useTheme();
  const { current, next } = sessionsAround(schedule, roomId, now);
  const time = (moment: number) => formatTime(moment, schedule.timeZone);
  const detail = [
    current && name,
    current?.recording === "refused" && "not streamed",
    current && `until ${time(current.end)}`,
    !current && next && `Next at ${time(next.start)}: ${next.title}`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Link asChild href={{ pathname: "/stream/[slug]", params: { slug } }}>
      <TouchableOpacity
        accessibilityRole="button"
        activeOpacity={0.5}
        style={StyleSheet.flatten([styles.row, { borderColor: colors.border }])}
      >
        <View style={[styles.picture, { backgroundColor: colors.border }]}>
          {poster ? (
            <Image
              source={{ uri: poster, cacheKey: `${poster}@${pictureVersion}` }}
              cachePolicy="memory"
              style={StyleSheet.absoluteFill}
            />
          ) : null}
        </View>
        <View style={styles.text}>
          <Text
            numberOfLines={2}
            style={[styles.title, { color: colors.text }]}
          >
            {current?.title ?? name}
          </Text>
          {detail ? (
            <Text
              numberOfLines={1}
              style={[styles.detail, { color: colors.text }]}
            >
              {detail}
            </Text>
          ) : null}
        </View>
      </TouchableOpacity>
    </Link>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
    marginHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  picture: {
    width: 112,
    aspectRatio: 16 / 9,
    borderRadius: 8,
    borderCurve: "continuous",
    overflow: "hidden",
  },
  text: { flex: 1, gap: 2 },
  title: { fontSize: 17 },
  detail: { fontSize: 15, opacity: 0.6 },
});
