import SegmentedControl from "@react-native-segmented-control/segmented-control";
import { Stack, useTheme } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Button,
  FlatList,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-screens/experimental";
import {
  CalendarGrid,
  type CalendarGridHandle,
} from "@/calendar/calendar-grid";
import { dayAt, openingTime, programStart } from "@/calendar/layout";
import { now } from "@/clock";
import { formatDay } from "@/schedule/format";
import type { Schedule } from "@/schedule/schedule";
import { createSearch } from "@/schedule/search";
import { useSchedule } from "@/schedule/use-schedule";
import { SessionRow } from "@/sessions/session-row";

const LONG_ABSENCE_MS = 10 * 60_000;

export default function CalendarScreen() {
  const { schedule, failed, refresh } = useSchedule();
  const { colors } = useTheme();

  if (schedule) return <Calendar schedule={schedule} />;
  return (
    <View style={styles.center}>
      {failed ? (
        <>
          <Text style={[styles.message, { color: colors.text }]}>
            The schedule could not be loaded.
          </Text>
          <Button title="Try again" onPress={refresh} />
        </>
      ) : (
        <ActivityIndicator />
      )}
    </View>
  );
}

function Calendar({ schedule }: { schedule: Schedule }) {
  const grid = useRef<CalendarGridHandle>(null);
  const [query, setQuery] = useState("");
  const searching = query.trim() !== "";
  const [initialTime] = useState(() => openingTime(schedule, now()));
  const [visibleTime, setVisibleTime] = useState(initialTime);

  const day = dayAt(schedule.days, visibleTime);

  useEffect(() => {
    let leftAt: number | null = null;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "background") leftAt = Date.now();
      if (state !== "active" || leftAt === null) return;
      if (Date.now() - leftAt > LONG_ABSENCE_MS) {
        grid.current?.scrollToTime(openingTime(schedule, now()), false);
      }
      leftAt = null;
    });
    return () => subscription.remove();
  }, [schedule]);

  return (
    <>
      <Stack.SearchBar
        // The integrated placements do not report closing the search, see
        // https://github.com/software-mansion/react-native-screens/issues/5075
        placement="stacked"
        placeholder="Sessions, people, places"
        onChangeText={(event) => setQuery(event.nativeEvent.text)}
        onCancelButtonPress={() => setQuery("")}
      />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button
          icon="clock"
          accessibilityLabel="Now"
          onPress={() =>
            grid.current?.scrollToTime(openingTime(schedule, now()), true)
          }
        />
      </Stack.Toolbar>

      {/* Knows the header and the tab bar, which is at the side on iPhone Duo. */}
      <SafeAreaView
        accessibilityElementsHidden={searching}
        importantForAccessibility={searching ? "no-hide-descendants" : "auto"}
        edges={{ top: true, left: true, right: true }}
        style={styles.calendar}
      >
        <SegmentedControl
          style={styles.days}
          values={schedule.days.map(formatDay)}
          selectedIndex={schedule.days.indexOf(day)}
          onChange={(event) => {
            const next = schedule.days[event.nativeEvent.selectedSegmentIndex];
            if (!next) return;
            grid.current?.scrollToTime(programStart(schedule, next), true);
          }}
        />
        <CalendarGrid
          ref={grid}
          schedule={schedule}
          initialTime={initialTime}
          onTimeChange={setVisibleTime}
        />
      </SafeAreaView>
      {/* Covers the calendar instead of replacing it, which keeps its position. */}
      {searching ? <SearchResults schedule={schedule} query={query} /> : null}
    </>
  );
}

function SearchResults({
  schedule,
  query,
}: {
  schedule: Schedule;
  query: string;
}) {
  const { colors } = useTheme();
  // Building the index is slow, and the React Compiler does not cache it.
  const search = useMemo(() => createSearch(schedule), [schedule]);

  return (
    <FlatList
      style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }]}
      data={search(query)}
      keyExtractor={(session) => session.id}
      renderItem={({ item }) => (
        <SessionRow session={item} schedule={schedule} />
      )}
      contentInsetAdjustmentBehavior="automatic"
      keyboardDismissMode="on-drag"
      ListEmptyComponent={
        <Text style={[styles.message, { color: colors.text }]}>
          No sessions found.
        </Text>
      }
    />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8 },
  message: { textAlign: "center", padding: 24, fontSize: 17, opacity: 0.6 },
  calendar: { flex: 1 },
  days: { marginHorizontal: 16, marginVertical: 8 },
});
