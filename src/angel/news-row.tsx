import { useRouter, useTheme } from "expo-router";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { formatMoment } from "@/schedule/format";
import type { Schedule } from "@/schedule/schedule";
import type { News } from "./news";
import { useUnread } from "./read-news";

export function NewsRow({
  news,
  schedule,
  tab,
}: {
  news: News;
  schedule: Schedule;
  /** The tab whose stack opens the details. */
  tab: "angel" | "search";
}) {
  const { colors } = useTheme();
  const router = useRouter();
  const isUnread = useUnread([news]).length > 0;
  const published = formatMoment(news.published, schedule);
  const updated = formatMoment(news.updated, schedule);

  return (
    <TouchableOpacity
      accessibilityRole="button"
      activeOpacity={0.5}
      onPress={() =>
        router.push({ pathname: `/${tab}/news/[id]`, params: { id: news.id } })
      }
      style={[styles.row, { borderColor: colors.border }]}
    >
      {isUnread ? (
        <View
          accessible
          accessibilityLabel="Unread"
          style={[styles.unread, { backgroundColor: colors.primary }]}
        />
      ) : null}
      <Text numberOfLines={2} style={[styles.title, { color: colors.text }]}>
        {news.title}
      </Text>
      <Text style={[styles.detail, { color: colors.text }]}>
        {[updated === published ? published : `updated ${updated}`, news.author]
          .filter(Boolean)
          .join(" · ")}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingVertical: 12,
    marginHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  // In the margin, like in Mail, so that all titles line up.
  unread: {
    position: "absolute",
    left: -12,
    top: 19,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  title: { fontSize: 17 },
  detail: { fontSize: 15, opacity: 0.6 },
});
