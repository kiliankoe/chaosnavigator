import { useLocalSearchParams, useTheme } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { isInCalendar } from "@/calendar/layout";
import { ShowInCalendar } from "@/calendar/show-in-calendar";
import { BesideTabBar } from "@/components/beside-tab-bar";
import { Markdown } from "@/components/markdown";
import { openLink } from "@/components/open-link";
import { ScheduleLoading } from "@/components/schedule-loading";
import { formatPeriod } from "@/schedule/format";
import { useSchedule } from "@/schedule/use-schedule";
import { useAngel } from "./use-angel";

/** The shift given by the route's `id`. */
export function ShiftDetails({
  tab,
}: {
  tab: "angel" | "calendar" | "search";
}) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { schedule } = useSchedule();
  const { connected, shifts } = useAngel();
  const { colors } = useTheme();

  const text = { color: colors.text };
  const shift = shifts?.find((candidate) => candidate.id === id);
  if (!schedule || connected === null) return <ScheduleLoading />;
  if (!shift) {
    return (
      <BesideTabBar>
        <Text style={[styles.missing, text]}>
          This shift is no longer in your list.
        </Text>
      </BesideTabBar>
    );
  }

  // Sets, since the Engelsystem may give the same text twice.
  const facts = new Set([
    formatPeriod(shift, schedule),
    shift.place,
    shift.type,
  ]);
  facts.delete(shift.title);
  const descriptions = new Set(shift.descriptions);
  const links = [
    { title: "Show on c3nav", url: shift.mapUrl },
    { title: "Open in Engelsystem", url: shift.url },
  ];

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
          {shift.title}
        </Text>
        <View style={styles.facts}>
          {[...facts].map((fact) => (
            <Text key={fact} selectable style={[styles.fact, text]}>
              {fact}
            </Text>
          ))}
        </View>
        {isInCalendar(shift, schedule) ? (
          <ShowInCalendar tab={tab} shift={shift.id} />
        ) : null}
        {links.map(({ title, url }) =>
          url ? (
            <Text
              key={title}
              accessibilityRole="link"
              onPress={() => openLink(url)}
              style={[styles.link, { color: colors.primary }]}
            >
              {title}
            </Text>
          ) : null,
        )}
        {shift.comment ? (
          <Text selectable style={[styles.comment, text]}>
            Your note: {shift.comment}
          </Text>
        ) : null}
        {[...descriptions].map((markdown) => (
          <Markdown key={markdown} base={shift.url}>
            {markdown}
          </Markdown>
        ))}
      </ScrollView>
    </BesideTabBar>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 16 },
  missing: { padding: 24, textAlign: "center", fontSize: 17, opacity: 0.6 },
  title: { fontSize: 28, fontWeight: "700" },
  facts: { gap: 4 },
  fact: { fontSize: 15, opacity: 0.7 },
  link: { fontSize: 17 },
  comment: { fontSize: 17 },
});
