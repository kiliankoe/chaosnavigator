import { useIsFocused, useLocalSearchParams, useTheme } from "expo-router";
import { useEffect } from "react";
import { ScrollView, StyleSheet, Text } from "react-native";
import { BesideTabBar } from "@/components/beside-tab-bar";
import { Markdown } from "@/components/markdown";
import { openLink } from "@/components/open-link";
import { ScheduleLoading } from "@/components/schedule-loading";
import { formatMoment } from "@/schedule/format";
import { useSchedule } from "@/schedule/use-schedule";
import { markAsRead } from "./read-news";
import { useAngel } from "./use-angel";

/** The news given by the route's `id`. */
export function NewsDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { schedule } = useSchedule();
  const { connected, news } = useAngel();
  const { colors } = useTheme();

  const text = { color: colors.text };
  const item = news?.find((candidate) => candidate.id === id);
  // Below another tab, the page would take in an update that nobody sees.
  const isFocused = useIsFocused();
  useEffect(() => {
    if (item && isFocused) markAsRead([item]);
  }, [item, isFocused]);
  if (!schedule || connected === null) return <ScheduleLoading />;
  if (!item) {
    return (
      <BesideTabBar>
        <Text style={[styles.missing, text]}>This item is not available.</Text>
      </BesideTabBar>
    );
  }

  const { title, author, url } = item;
  const published = formatMoment(item.published, schedule);
  const updated = formatMoment(item.updated, schedule);
  return (
    <BesideTabBar>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
      >
        <Text
          selectable
          accessibilityRole="header"
          style={[styles.title, text]}
        >
          {title}
        </Text>
        <Text selectable style={[styles.fact, text]}>
          {[published, updated !== published && `updated ${updated}`, author]
            .filter(Boolean)
            .join(" · ")}
        </Text>
        <Markdown base={url}>{item.text}</Markdown>
        <Text
          accessibilityRole="link"
          onPress={() => openLink(url)}
          style={[styles.link, { color: colors.primary }]}
        >
          Open in Engelsystem
        </Text>
      </ScrollView>
    </BesideTabBar>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 16 },
  missing: { padding: 24, textAlign: "center", fontSize: 17, opacity: 0.6 },
  title: { fontSize: 28, fontWeight: "700" },
  fact: { fontSize: 15, opacity: 0.7 },
  link: { fontSize: 17 },
});
